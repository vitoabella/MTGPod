import { Hono, type Context } from "hono";

import type { PlayerListResponse, PlayerResponse, PlayerStatsResponse } from "../../shared/api";
import { LIMITS } from "../../shared/api";
import { computePlayerOverview } from "../../shared/stats";
import {
  buildGameRecord,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
  playerSummary,
  rosterSummaries,
} from "../views";
import { DeckConflictError, PlayerNameConflictError, type StoredPlayer } from "../store";
import {
  isRecord,
  validateCreatePlayerInput,
  validateSaveDeckInput,
  validateUpdateDeckInput,
  validateUpdatePlayerInput,
} from "../validation";
import {
  callerFor,
  commanderFailure,
  conflict,
  invalid,
  isUuid,
  notFound,
  podForName,
  readJson,
  requireRecord,
  unofferedFields,
  type Caller,
  type RouteDeps,
} from "./support";

export function createPlayerRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, commanders, now } = deps;

  /** One roster name with everything it carries, for an answer that changes it. */
  async function summaryOf(player: StoredPlayer) {
    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers([player]));
    return playerSummary(store, deps.accounts, deps.commanders, player.podId, player, cards);
  }

  /**
   * The decks of a name may be kept by whoever may record, as its usual
   * commander is, and by the account that claimed the name, as its own line
   * and accent are. Anyone else is refused as a recording stranger would be.
   */
  function requireDeckKeeper(c: Context, caller: Caller, playerId: string): Response | null {
    const mayRecord = caller.keyValid || caller.role === "owner" || caller.role === "recorder";
    const claimedSelf = caller.user !== null && caller.playerId === playerId;
    return mayRecord || claimedSelf ? null : requireRecord(c, caller);
  }

  /**
   * A name somebody has claimed keeps the decks of the account behind it, and
   * those are the same in every pod: they are kept on My profile, never on a
   * pod's settings. The pod's own deck routes are for names nobody has claimed.
   */
  function ownDecksOnProfile(c: Context, player: StoredPlayer): Response | null {
    if (player.accountId === null) return null;
    return conflict(
      c,
      `${player.name} keeps their decks on their profile, where the account behind the name sets them up. They are offered in every pod.`,
    );
  }

  app.get("/pods/:name/players", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const roster = await store.listPlayers(pod.id);
    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers(roster));
    const body: PlayerListResponse = {
      players: await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards),
    };
    return c.json(body);
  });

  app.get("/pods/:name/players/:playerId/stats", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const roster = await store.listPlayers(pod.id);
    const games = await store.listGames(pod.id);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    const players = await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards);
    const records = games.map((game) => buildGameRecord(game, cards));
    const summary = players.find((entry) => entry.id === player.id);
    if (!summary) return notFound(c);

    // The player's page covers every game of the pod, not only one season.
    const body: PlayerStatsResponse = {
      stats: computePlayerOverview(summary, players, records),
    };
    return c.json(body);
  });

  app.post("/pods/:name/players", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validateCreatePlayerInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    // The commander is looked up now, so a card Scryfall does not know is refused by name.
    if (draft.value.commanderCardId !== null) {
      try {
        await commanders.resolve([draft.value.commanderCardId]);
      } catch (error) {
        const answer = commanderFailure(c, error, () => "commanderCardId");
        if (answer) return answer;
        throw error;
      }
    }

    let player;
    try {
      player = await store.addPlayer(pod.id, draft.value);
    } catch (error) {
      if (error instanceof PlayerNameConflictError) {
        return conflict(c, "A player with that name is already on the roster.");
      }
      throw error;
    }

    const body: PlayerResponse = { player: await summaryOf(player) };
    return c.json(body, 201);
  });

  app.patch("/pods/:name/players/:playerId", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const existing = await store.findPlayer(pod.id, playerId);
    if (!existing) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    const mayRecord =
      caller.keyValid || caller.role === "owner" || caller.role === "recorder";
    const raw = await readJson(c);

    // The account that claimed a name may dress it without a recording role.
    const claimedSelf = caller.user !== null && caller.playerId === playerId;
    const styleOnly =
      isRecord(raw) && raw.name === undefined && raw.commanderCardId === undefined;
    if (!mayRecord && !(claimedSelf && styleOnly)) {
      const denied = requireRecord(c, caller);
      if (denied) return denied;
    }

    const draft = validateUpdatePlayerInput(raw);
    if (!draft.ok) return invalid(c, draft.fields);

    if (draft.value.accent !== undefined) {
      const unoffered = unofferedFields(await deps.site.switches(), [
        { list: "accents", singular: "color scheme", value: draft.value.accent, current: existing.accent, field: "accent" },
      ]);
      if (unoffered) return invalid(c, unoffered);
    }

    if (draft.value.commanderCardId) {
      try {
        await commanders.resolve([draft.value.commanderCardId]);
      } catch (error) {
        const answer = commanderFailure(c, error, () => "commanderCardId");
        if (answer) return answer;
        throw error;
      }
    }

    let player;
    try {
      player = await store.updatePlayer(pod.id, playerId, draft.value);
    } catch (error) {
      if (error instanceof PlayerNameConflictError) {
        return conflict(c, "A player with that name is already on the roster.");
      }
      throw error;
    }
    if (!player) return notFound(c);

    const body: PlayerResponse = { player: await summaryOf(player) };
    return c.json(body);
  });

  app.delete("/pods/:name/players/:playerId", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    if (await store.playerHasGames(pod.id, playerId)) {
      return conflict(c, `${player.name} has recorded games and can be renamed instead.`);
    }

    const removed = await store.deletePlayer(pod.id, playerId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  app.post("/pods/:name/players/:playerId/decks", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const denied = requireDeckKeeper(c, await callerFor(c, pod, deps), playerId);
    if (denied) return denied;

    const draft = validateSaveDeckInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const onProfile = ownDecksOnProfile(c, player);
    if (onProfile) return onProfile;

    const kept = (await store.listPlayerDecks(pod.id)).filter((deck) => deck.playerId === playerId);
    if (kept.length >= LIMITS.decksPerPlayer) {
      return invalid(c, {
        body: `${player.name} already keeps ${LIMITS.decksPerPlayer} decks, the most one name can. Remove one before adding another.`,
      });
    }

    try {
      await commanders.resolve([draft.value.commanderCardId]);
    } catch (error) {
      const answer = commanderFailure(c, error, () => "commanderCardId");
      if (answer) return answer;
      throw error;
    }

    try {
      await store.addPlayerDeck({ playerId, ...draft.value });
    } catch (error) {
      if (error instanceof DeckConflictError) {
        return conflict(c, `${player.name} already has a deck with that commander and nickname.`);
      }
      throw error;
    }

    const body: PlayerResponse = { player: await summaryOf(player) };
    return c.json(body, 201);
  });

  app.patch("/pods/:name/players/:playerId/decks/:deckId", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    const deckId = c.req.param("deckId");
    if (!isUuid(playerId) || !isUuid(deckId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const denied = requireDeckKeeper(c, await callerFor(c, pod, deps), playerId);
    if (denied) return denied;

    const draft = validateUpdateDeckInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const onProfile = ownDecksOnProfile(c, player);
    if (onProfile) return onProfile;

    let deck;
    try {
      deck = await store.renamePlayerDeck(pod.id, deckId, draft.value.nickname, now());
    } catch (error) {
      if (error instanceof DeckConflictError) {
        return conflict(c, `${player.name} already has a deck with that commander and nickname.`);
      }
      throw error;
    }
    if (!deck) return notFound(c);

    const body: PlayerResponse = { player: await summaryOf(player) };
    return c.json(body);
  });

  app.delete("/pods/:name/players/:playerId/decks/:deckId", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    const deckId = c.req.param("deckId");
    if (!isUuid(playerId) || !isUuid(deckId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const denied = requireDeckKeeper(c, await callerFor(c, pod, deps), playerId);
    if (denied) return denied;

    const onProfile = ownDecksOnProfile(c, player);
    if (onProfile) return onProfile;

    const removed = await store.deletePlayerDeck(pod.id, deckId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  return app;
}
