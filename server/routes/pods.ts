import { Hono } from "hono";

import type {
  AccessResponse,
  CreatePodResponse,
  PodOverviewResponse,
  PodResponse,
  PodStatisticsResponse,
  StatsResponse,
} from "../../shared/api";
import {
  computeCommanderLeaders,
  computePairTally,
  computePodOverview,
  computePodStatistics,
  computeStandings,
} from "../../shared/stats";
import { lastBracket } from "../../shared/bracket";
import { computePodTrophies } from "../trophies";
import {
  accountCardsFor,
  accountProgressFor,
  buildGameRecord,
  buildPodSummary,
  buildPlayerSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
} from "../views";
import { generateOwnerKey, hashOwnerKey } from "../owner-key";
import { generateSlug } from "../slug";
import { PlayerNameConflictError, SlugConflictError, type StoredPod } from "../store";
import { validatePodBannerInput, validatePodInput, validatePodUpdateInput } from "../validation";
import {
  accessFor,
  callerFor,
  commanderFailure,
  conflict,
  invalid,
  notFound,
  podForSlug,
  readJson,
  requirePodMember,
  requirePodOwner,
  statsPeriodFromQuery,
  unofferedFields,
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

    // A color scheme or a background the administrator switched off can be kept but not chosen anew.
    if (draft.value.accent !== undefined || draft.value.pattern !== undefined) {
      const unoffered = unofferedFields(await deps.site.switches(), [
        { list: "accents", singular: "color scheme", value: draft.value.accent, current: pod.accent, field: "accent" },
        { list: "patterns", singular: "background", value: draft.value.pattern, current: pod.pattern, field: "pattern" },
      ]);
      if (unoffered) return invalid(c, unoffered);
    }

    const updated = await store.updatePod(pod.id, draft.value);
    if (!updated) return notFound(c);

    // The slug and the owner key stay as they were.
    const body: PodResponse = { pod: await buildPodSummary(store, updated, now()) };
    return c.json(body);
  });

  /** The pod's banner: any member of the pod, or its owner key, may set the scene. */
  app.patch("/pods/:slug/banner", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requirePodMember(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validatePodBannerInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const unoffered = unofferedFields(await deps.site.switches(), [
      { list: "places", singular: "place", value: draft.value, current: pod.bannerScene, field: "scene" },
    ]);
    if (unoffered) return invalid(c, unoffered);

    const updated = await store.updatePod(pod.id, { bannerScene: draft.value });
    if (!updated) return notFound(c);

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

    const span = statsPeriodFromQuery(c.req.query("season"), now());
    if (!span.ok) return invalid(c, span.fields);

    const roster = await store.listPlayers(pod.id);
    // The last bracket is one game's detail, so it stays with whoever may see the games.
    const canViewGames = accessFor(pod, await callerFor(c, pod, deps)).canViewGames;
    // Every game is read for All time, and for whoever may see the games, to find the last bracket.
    const everyGame = span.period.kind === "all" || canViewGames ? await store.listGames(pod.id) : [];
    const games =
      span.period.kind === "all"
        ? everyGame
        : await store.listGamesInRange(pod.id, span.period.season.startsOn, span.period.season.endsOn);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    // Statistics stay public even for a private pod; its game log does not.
    const savedCards = await accountCardsFor(store, roster);
    const progress = await accountProgressFor(store, deps.accounts, roster);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
    const players = roster.map((player) => buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn));
    const records = games.map((game) => buildGameRecord(game, cards));

    const body: StatsResponse = {
      standings: computeStandings(players, records),
      commanders: computeCommanderLeaders(records),
      pairs: computePairTally(players, records),
      lastBracket: canViewGames
        ? lastBracket(
            everyGame.map((game) => ({
              id: game.id,
              playedOn: game.playedOn,
              createdAt: game.createdAt.toISOString(),
              bracket: game.bracket,
            })),
          )
        : null,
    };
    return c.json(body);
  });

  /**
   * The pod record: counts and fun statistics over every season. Public, like
   * the statistics, and it names no date of play.
   */
  app.get("/pods/:slug/overview", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const at = now();
    const roster = await store.listPlayers(pod.id);
    const games = await store.listGames(pod.id);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    const savedCards = await accountCardsFor(store, roster);
    const progress = await accountProgressFor(store, deps.accounts, roster);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
    const players = roster.map((player) => buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn));
    const records = games.map((game) => buildGameRecord(game, cards));
    // The pod's trophies, and how many pods hold each of them, for the rarest plaque.
    const trophies = await computePodTrophies(store, pod, at);

    const body: PodOverviewResponse = {
      overview: computePodOverview({ players, games: records, trophies }),
    };
    return c.json(body);
  });

  /**
   * The detailed statistics page over every season. Public, except that a
   * private pod's days of play stay with whoever may see its games.
   */
  app.get("/pods/:slug/statistics", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    const roster = await store.listPlayers(pod.id);
    const games = await store.listGames(pod.id);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    const savedCards = await accountCardsFor(store, roster);
    const progress = await accountProgressFor(store, deps.accounts, roster);
    const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
    const players = roster.map((player) => buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn));
    const records = games.map((game) => buildGameRecord(game, cards));

    const body: PodStatisticsResponse = {
      statistics: computePodStatistics({
        players,
        games: records,
        includeNights: accessFor(pod, caller).canViewGames,
      }),
    };
    return c.json(body);
  });

  return app;
}
