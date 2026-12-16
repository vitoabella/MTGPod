import { Hono } from "hono";

import type { AccessResponse, CreatePodResponse, PodResponse, StatsResponse } from "../../shared/api";
import { computeCommanderLeaders, computePairTally, computeStandings } from "../../shared/stats";
import { buildGameRecord, buildPodSummary, buildPlayerSummary, commanderCards, commanderIdsInGames, commanderIdsInPlayers } from "../views";
import { generateOwnerKey, hashOwnerKey } from "../owner-key";
import { generateSlug } from "../slug";
import { PlayerNameConflictError, SlugConflictError, type StoredPod } from "../store";
import { validatePodInput, validatePodUpdateInput } from "../validation";
import {
  accessFor,
  callerFor,
  commanderFailure,
  conflict,
  invalid,
  notFound,
  podForSlug,
  readJson,
  requirePodOwner,
  seasonFromQuery,
  type RouteDeps,
} from "./support";

const SLUG_ATTEMPTS = 5;

export function createPodRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, commanders, now } = deps;

  app.post("/pods", async (c) => {
    const draft = validatePodInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);
    const players = draft.value.players;

    try {
      await commanders.resolve(
        players
          .map((player) => player.commanderCardId)
          .filter((id): id is string => id !== null),
      );
    } catch (error) {
      const answer = commanderFailure(c, error, (cardId) => {
        const index = players.findIndex((player) => player.commanderCardId === cardId);
        return index === -1 ? undefined : `players[${index}].commanderCardId`;
      });
      if (answer) return answer;
      throw error;
    }

    // The key is shown once; only its hash is kept.
    const ownerToken = generateOwnerKey();
    const ownerKeyHash = hashOwnerKey(ownerToken);

    let created: { pod: StoredPod } | null = null;
    let slug = "";
    for (let attempt = 0; attempt < SLUG_ATTEMPTS && !created; attempt += 1) {
      slug = generateSlug();
      if (await store.slugTaken(slug)) continue;
      try {
        created = await store.createPod({
          slug,
          name: draft.value.name,
          tagline: draft.value.tagline,
          isPrivate: draft.value.isPrivate,
          ownerKeyHash,
          players,
        });
      } catch (error) {
        if (error instanceof SlugConflictError) continue;
        if (error instanceof PlayerNameConflictError) {
          return conflict(c, "Each player name must be unique, ignoring case.");
        }
        throw error;
      }
    }

    if (!created) throw new Error("Could not find a free pod address.");

    const body: CreatePodResponse = {
      pod: await buildPodSummary(store, created.pod, now()),
      ownerToken,
    };
    return c.json(body, 201);
  });

  app.get("/pods/:slug", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const body: PodResponse = { pod: await buildPodSummary(store, pod, now()) };
    return c.json(body);
  });

  app.patch("/pods/:slug", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validatePodUpdateInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const updated = await store.updatePod(pod.id, draft.value);
    if (!updated) return notFound(c);

    // The slug and the owner key stay as they were.
    const body: PodResponse = { pod: await buildPodSummary(store, updated, now()) };
    return c.json(body);
  });

  app.get("/pods/:slug/access", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    const body: AccessResponse = accessFor(pod, caller);
    return c.json(body);
  });

  app.get("/pods/:slug/stats", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const season = seasonFromQuery(c.req.query("season"), now());
    if (!season.ok) return invalid(c, season.fields);

    const roster = await store.listPlayers(pod.id);
    const games = await store.listGamesInRange(pod.id, season.season.startsOn, season.season.endsOn);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    // Statistics stay public even for a private pod; its game log does not.
    const players = roster.map((player) => buildPlayerSummary(player, cards));
    const records = games.map((game) => buildGameRecord(game, cards));

    const body: StatsResponse = {
      standings: computeStandings(players, records),
      commanders: computeCommanderLeaders(records),
      pairs: computePairTally(players, records),
    };
    return c.json(body);
  });

  return app;
}
