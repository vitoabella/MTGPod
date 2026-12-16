import { Hono, type Context } from "hono";

import {
  IDEMPOTENCY_HEADER,
  type CommanderCard,
  type GameListResponse,
  type SaveGameResponse,
} from "../../shared/api";
import type { GameInput, Store, StoredGame, StoredPod } from "../store";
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

/** The usual save answer, with the game's commanders read from the cache. */
async function savedGameResponse(
  store: Store,
  pod: StoredPod,
  game: StoredGame,
  now: Date,
): Promise<SaveGameResponse> {
  const cards = await commanderCards(store, commanderIdsInGames([game]));
  return {
    game: buildGameRecord(game, cards),
    pod: await buildPodSummary(store, pod, now),
  };
}

export function createGameRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/pods/:slug/games", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    // A private pod's game log is for its owner and members; statistics stay public.
    const caller = await callerFor(c, pod, deps);
    if (pod.isPrivate && !caller.keyValid && caller.role === null) return privateGames(c);

    const season = seasonFromQuery(c.req.query("season"), now());
    if (!season.ok) return invalid(c, season.fields);

    const games = await store.listGamesInRange(pod.id, season.season.startsOn, season.season.endsOn);
    const cards = await commanderCards(store, commanderIdsInGames(games));
    const body: GameListResponse = { games: games.map((game) => buildGameRecord(game, cards)) };
    return c.json(body);
  });

  app.post("/pods/:slug/games", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const keyResult = validateIdempotencyKey(c.req.header(IDEMPOTENCY_HEADER));
    if (!keyResult.ok) return invalid(c, keyResult.fields);
    const idempotencyKey = keyResult.key;

    // A retry of a save that already happened gets the first game back, unchanged.
    if (idempotencyKey !== null) {
      const existing = await store.findGameByIdempotencyKey(pod.id, idempotencyKey);
      if (existing) return c.json(await savedGameResponse(store, pod, existing, now()), 200);
    }

    const prepared = await prepareGame(c, pod, deps);
    if (!prepared.ok) return prepared.response;

    const saved = await store.createGame(pod.id, toGameInput(prepared.draft), idempotencyKey);
    if (!saved.created) {
      // A simultaneous retry saved first; answer with that game instead.
      return c.json(await savedGameResponse(store, pod, saved.game, now()), 200);
    }

    const body: SaveGameResponse = {
      game: buildGameRecord(saved.game, prepared.cards),
      pod: await buildPodSummary(store, pod, now()),
    };
    return c.json(body, 201);
  });

  app.patch("/pods/:slug/games/:gameId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requireRecord(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const gameId = c.req.param("gameId");
    if (!isUuid(gameId)) return notFound(c);
    const existing = await store.findGame(pod.id, gameId);
    if (!existing) return notFound(c);

    const prepared = await prepareGame(c, pod, deps);
    if (!prepared.ok) return prepared.response;

    const game = await store.replaceGame(pod.id, gameId, toGameInput(prepared.draft));
    if (!game) return notFound(c);

    const body: SaveGameResponse = {
      game: buildGameRecord(game, prepared.cards),
      pod: await buildPodSummary(store, pod, now()),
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
