import { Hono } from "hono";

import type { CommanderCard, PlayerListResponse, PlayerResponse, PlayerStatsResponse } from "../../shared/api";
import { computePlayerOverview } from "../../shared/stats";
import {
  accountCardsFor,
  accountProgressFor,
  buildGameRecord,
  buildPlayerSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
} from "../views";
import { PlayerNameConflictError } from "../store";
import { validateCreatePlayerInput, validateUpdatePlayerInput, isRecord } from "../validation";
import {
  callerFor,
  commanderFailure,
  conflict,
  invalid,
  isUuid,
  notFound,
  podForSlug,
  readJson,
  requireRecord,
  unofferedFields,
  type RouteDeps,
} from "./support";

export function createPlayerRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, commanders } = deps;

  app.get("/pods/:slug/players", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const roster = await store.listPlayers(pod.id);
    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers(roster));
    const savedCards = await accountCardsFor(store, roster);
    const progress = await accountProgressFor(store, deps.accounts, roster);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
    const body: PlayerListResponse = {
      players: roster.map((player) => buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn)),
    };
    return c.json(body);
  });

  app.get("/pods/:slug/players/:playerId/stats", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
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
    const savedCards = await accountCardsFor(store, roster);
    const progress = await accountProgressFor(store, deps.accounts, roster);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);

    const players = roster.map((entry) => buildPlayerSummary(entry, cards, savedCards, progress, firstPlayedOn));
    const records = games.map((game) => buildGameRecord(game, cards));
    const summary = players.find((entry) => entry.id === player.id);
    if (!summary) return notFound(c);

    // The player's page covers every game of the pod, not only one season.
    const body: PlayerStatsResponse = {
      stats: computePlayerOverview(summary, players, records),
    };
    return c.json(body);
  });

  app.post("/pods/:slug/players", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validateCreatePlayerInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    let resolved: Map<string, CommanderCard> = new Map();
    if (draft.value.commanderCardId !== null) {
      try {
        resolved = await commanders.resolve([draft.value.commanderCardId]);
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

    const body: PlayerResponse = { player: buildPlayerSummary(player, resolved) };
    return c.json(body, 201);
  });

  app.patch("/pods/:slug/players/:playerId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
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

    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers([player]));
    const savedCards = await accountCardsFor(store, [player]);
    const progress = await accountProgressFor(store, deps.accounts, [player]);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
    const body: PlayerResponse = { player: buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn) };
    return c.json(body);
  });

  app.delete("/pods/:slug/players/:playerId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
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

  return app;
}
