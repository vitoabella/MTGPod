import { Hono, type Context } from "hono";

import {
  IDEMPOTENCY_HEADER,
  type CommanderCard,
  type GameListResponse,
  type SaveGameResponse,
} from "../../shared/api";
import type { GameInput, StoredPod } from "../store";
import { awardNewTrophies, ensureTrophiesStarted, gameAwardsFor } from "../trophies";
import { buildGameRecord, buildPodSummary, commanderCards, commanderIdsInGames } from "../views";
import { validateGameInput, validateIdempotencyKey, type GameDraft } from "../validation";
import {
  callerFor,
  commanderFailure,
  invalid,
  isUuid,
  localToday,
  notFound,
  podForSlug,
  privateGames,
  readJson,
  requireRecord,
  seasonFromQuery,
  type RouteDeps,
} from "./support";

type Prepared =
  | { ok: true; draft: GameDraft; cards: Map<string, CommanderCard> }
  | { ok: false; response: Response };

/** Validates a game body against the pod and resolves its commanders. */
async function prepareGame(c: Context, pod: StoredPod, deps: RouteDeps): Promise<Prepared> {
  const roster = await deps.store.listPlayers(pod.id);
  const result = validateGameInput(await readJson(c), {
    today: localToday(deps.now()),
    roster: new Set(roster.map((player) => player.id)),
  });
  if (!result.ok) return { ok: false, response: invalid(c, result.fields) };

  const table = result.value.table;
  try {
    const cards = await deps.commanders.resolve(
      table
        .map((seat) => seat.commanderCardId)
        .filter((id): id is string => id !== null),
    );
    return { ok: true, draft: result.value, cards };
  } catch (error) {
    const answer = commanderFailure(c, error, (cardId) => {
      const index = table.findIndex((seat) => seat.commanderCardId === cardId);
      return index === -1 ? undefined : `table[${index}].commanderCardId`;
    });
    if (answer) return { ok: false, response: answer };
    throw error;
  }
}

function toGameInput(draft: GameDraft): GameInput {
  return {
    playedOn: draft.playedOn,
    winnerId: draft.winnerId,
    flavor: draft.flavor,
    howWon: draft.howWon,
    notes: draft.notes,
    oneSidedness: draft.oneSidedness,
    turnCount: draft.turnCount,
    // Seat order is the order the table was sent in.
    table: draft.table.map((seat, position) => ({ ...seat, position })),
  };
}

export function createGameRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/pods/:slug/games", async (c) => {
    const podInput = await podForSlug(store, c.req.param("slug"));
    if (!podInput) return notFound(c);

    // A private pod's game log is for its owner and members; statistics stay public.
    const caller = await callerFor(c, podInput, deps);
    if (podInput.isPrivate && !caller.keyValid && caller.role === null) return privateGames(c);

    const season = seasonFromQuery(c.req.query("season"), now());
    if (!season.ok) return invalid(c, season.fields);

    const pod = await ensureTrophiesStarted(store, podInput, now());
    const games = await store.listGamesInRange(pod.id, season.season.startsOn, season.season.endsOn);
    const cards = await commanderCards(store, commanderIdsInGames(games));
    const awardsByGame = await gameAwardsFor(store, pod.id, games.map((game) => game.id));
    const body: GameListResponse = {
      games: games.map((game) => buildGameRecord(game, cards, awardsByGame.get(game.id) ?? [])),
    };
    return c.json(body);
  });

  app.post("/pods/:slug/games", async (c) => {
    const podInput = await podForSlug(store, c.req.param("slug"));
    if (!podInput) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, podInput, deps));
    if (denied) return denied;

    const keyResult = validateIdempotencyKey(c.req.header(IDEMPOTENCY_HEADER));
    if (!keyResult.ok) return invalid(c, keyResult.fields);
    const idempotencyKey = keyResult.key;
    const at = now();

    // A retry of a save that already happened gets the first game back, unchanged.
    if (idempotencyKey !== null) {
      const existing = await store.findGameByIdempotencyKey(podInput.id, idempotencyKey);
      if (existing) {
        const pod = await ensureTrophiesStarted(store, podInput, at);
        const cards = await commanderCards(store, commanderIdsInGames([existing]));
        const awardsByGame = await gameAwardsFor(store, pod.id, [existing.id]);
        const body: SaveGameResponse = {
          game: buildGameRecord(existing, cards, awardsByGame.get(existing.id) ?? []),
          pod: await buildPodSummary(store, pod, at),
          awards: [],
        };
        return c.json(body, 200);
      }
    }

    // Archive the pod's older games before this save, so its awards are live.
    const pod = await ensureTrophiesStarted(store, podInput, at);

    const prepared = await prepareGame(c, pod, deps);
    if (!prepared.ok) return prepared.response;

    const saved = await store.createGame(pod.id, toGameInput(prepared.draft), idempotencyKey);
    if (!saved.created) {
      // A simultaneous retry saved first; answer with that game instead.
      const cards = await commanderCards(store, commanderIdsInGames([saved.game]));
      const awardsByGame = await gameAwardsFor(store, pod.id, [saved.game.id]);
      const body: SaveGameResponse = {
        game: buildGameRecord(saved.game, cards, awardsByGame.get(saved.game.id) ?? []),
        pod: await buildPodSummary(store, pod, at),
        awards: [],
      };
      return c.json(body, 200);
    }

    const awards = await awardNewTrophies(store, pod, at);
    const awardsByGame = await gameAwardsFor(store, pod.id, [saved.game.id]);
    const body: SaveGameResponse = {
      game: buildGameRecord(saved.game, prepared.cards, awardsByGame.get(saved.game.id) ?? []),
      pod: await buildPodSummary(store, pod, at),
      awards,
    };
    return c.json(body, 201);
  });

  app.patch("/pods/:slug/games/:gameId", async (c) => {
    const podInput = await podForSlug(store, c.req.param("slug"));
    if (!podInput) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, podInput, deps));
    if (denied) return denied;

    const gameId = c.req.param("gameId");
    if (!isUuid(gameId)) return notFound(c);
    const existing = await store.findGame(podInput.id, gameId);
    if (!existing) return notFound(c);

    const at = now();
    const pod = await ensureTrophiesStarted(store, podInput, at);
    const prepared = await prepareGame(c, pod, deps);
    if (!prepared.ok) return prepared.response;

    const game = await store.replaceGame(pod.id, gameId, toGameInput(prepared.draft));
    if (!game) return notFound(c);

    const awards = await awardNewTrophies(store, pod, at);
    const awardsByGame = await gameAwardsFor(store, pod.id, [gameId]);
    const body: SaveGameResponse = {
      game: buildGameRecord(game, prepared.cards, awardsByGame.get(gameId) ?? []),
      pod: await buildPodSummary(store, pod, at),
      awards,
    };
    return c.json(body);
  });

  app.delete("/pods/:slug/games/:gameId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const gameId = c.req.param("gameId");
    if (!isUuid(gameId)) return notFound(c);
    const removed = await store.deleteGame(pod.id, gameId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  return app;
}
