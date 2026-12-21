import { Hono } from "hono";

import type {
  AccessResponse,
  CreatePodResponse,
  GameRecord,
  InviteLinkResponse,
  PodNameCheckResponse,
  PodOverviewResponse,
  PodResponse,
  PodStatisticsResponse,
  StatsResponse,
} from "../../shared/api";
import { ALL_SEASONS } from "../../shared/api";
import {
  computeCommanderLeaders,
  computePairTally,
  computePodOverview,
  computePodStatistics,
  computeStandings,
  trophiesEarnedIn,
} from "../../shared/stats";
import { lastBracket } from "../../shared/bracket";
import { computePodTrophies } from "../trophies";
import {
  buildGameRecord,
  buildPodSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
  rosterSummaries,
} from "../views";
import { generateOwnerKey, hashOwnerKey } from "../owner-key";
import { PodNameConflictError, PlayerNameConflictError, type StoredPod } from "../store";
import { validatePodBannerInput, validatePodInput, validatePodUpdateInput } from "../validation";
import {
  accessFor,
  callerFor,
  commanderFailure,
  conflict,
  fail,
  invalid,
  notFound,
  podDeleted,
  podForName,
  podIsOwnersOwn,
  readJson,
  requirePodMember,
  requirePodOwner,
  statsPeriodFromQuery,
  type StatsPeriod,
  unofferedFields,
  type RouteDeps,
  type StatsPeriodResult,
} from "./support";
import { POD_NAME_MAX, podNameForStorage, podNameProblem } from "../../shared/pod-name";
import { podDeletionDueAt, podDeletionState } from "../../shared/pod-deletion";
import { currentSeason, seasonForDate, type Season } from "../../shared/season";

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

    // Both keys are shown once; only their hashes are kept. The owner key owns
    // the pod; the invite link's key only lets its holder record and claim.
    const ownerToken = generateOwnerKey();
    const ownerKeyHash = hashOwnerKey(ownerToken);
    const inviteToken = generateOwnerKey();
    const inviteKeyHash = hashOwnerKey(inviteToken);

    let created: { pod: StoredPod };
    try {
      created = await store.createPod({
        name: draft.value.name,
        tagline: draft.value.tagline,
        isPrivate: draft.value.isPrivate,
        ownerKeyHash,
        inviteKeyHash,
        players,
        claimedPlayerIndex: draft.value.claimedPlayerIndex,
      });
    } catch (error) {
      if (error instanceof PodNameConflictError) {
        return fail(c, 409, "conflict", "That pod name is already taken.", { name: "That pod name is already taken. Try another." });
      }
      if (error instanceof PlayerNameConflictError) {
        return conflict(c, "Each player name must be unique, ignoring case.");
      }
      throw error;
    }

    const body: CreatePodResponse = {
      pod: await buildPodSummary(store, created.pod, now()),
      ownerToken,
      inviteToken,
    };
    return c.json(body, 201);
  });

  /**
   * A new invite link, for a pod whose owner lost the first one or was made
   * before invite links existed. The new key stops the old link at once; it
   * is shown once, and only its hash is kept. Owner only.
   */
  app.post("/pods/:name/invite-link", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const inviteToken = generateOwnerKey();
    const updated = await store.setInviteKeyHash(pod.id, hashOwnerKey(inviteToken));
    if (!updated) return notFound(c);

    const body: InviteLinkResponse = { inviteToken };
    return c.json(body, 201);
  });

  /**
   * Whether a pod name is still free, asked by the create form and the pod
   * settings as the visitor types. Public: it answers only about the name,
   * never about a pod, and a name that breaks a rule is simply not available.
   */
  app.get("/pod-name", async (c) => {
    const typed = c.req.query("name") ?? "";
    // A name far longer than any pod name is not checked further.
    const kept = typed.length <= POD_NAME_MAX * 2 ? podNameForStorage(typed) : null;
    const available = kept !== null && podNameProblem(kept) === undefined && !(await store.podNameTaken(kept));

    const body: PodNameCheckResponse = { podName: kept, available };
    return c.json(body);
  });

  app.get("/pods/:name", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const body: PodResponse = { pod: await buildPodSummary(store, pod, now()) };
    return c.json(body);
  });

  app.patch("/pods/:name", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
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

    let updated: StoredPod | null;
    try {
      updated = await store.updatePod(pod.id, draft.value);
    } catch (error) {
      if (error instanceof PodNameConflictError) {
        return fail(c, 409, "conflict", "That pod name is already taken.", {
          name: "That pod name is already taken. Try another.",
        });
      }
      throw error;
    }
    if (!updated) return notFound(c);

    // The owner key stays as it was. A new name is the pod's address from now on.
    const body: PodResponse = { pod: await buildPodSummary(store, updated, now()) };
    return c.json(body);
  });

  /** The pod's banner: any member of the pod, or its owner key, may set the scene. */
  app.patch("/pods/:name/banner", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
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

  app.get("/pods/:name/access", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    const body: AccessResponse = accessFor(pod, caller, now(), await podIsOwnersOwn(store, pod, caller));
    return c.json(body);
  });

  /**
   * Asks to delete the pod, which archives it at once. The pod stays open, but
   * nothing in it can be changed. When anyone else is in the pod it is deleted
   * POD_DELETION_DAYS days later, unless an owner cancels first; when the owner
   * who asks is the only one in it, it is deleted at once
   * (shared/pod-deletion.ts). Owner only. Asking again keeps the first
   * request, so its date, its day and its owner stand.
   */
  app.post("/pods/:name/deletion", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const at = now();
    if (podDeletionState(pod, at) === "deleted") return podDeleted(c);

    const caller = await callerFor(c, pod, deps);
    const denied = requirePodOwner(c, caller);
    if (denied) return denied;

    let requested = pod;
    if (pod.deletionRequestedAt === null) {
      // The owner is named as they are now: a signed-in owner by the ID of their account, or by its display name while it has none. An owner who holds only the owner link is asked for no name.
      const owner = caller.role === "owner" ? caller.user : null;
      const identity = owner ? (await deps.accounts.identities([owner.id])).get(owner.id) : undefined;
      // A pod nobody else is in is deleted as the owner asks, not archived for others to answer.
      const atOnce = await podIsOwnersOwn(store, pod, caller);
      requested = (await store.setPodDeletion(pod.id, {
        requestedAt: at,
        dueAt: podDeletionDueAt(at, atOnce),
        byUserId: owner?.id ?? null,
        byName: owner ? (identity?.accountId ?? owner.name) : null,
      })) ?? pod;
    }

    const body: PodResponse = { pod: await buildPodSummary(store, requested, at) };
    return c.json(body, 201);
  });

  /**
   * Cancels the pod's deletion, which ends its archive: the pod can be recorded
   * in and changed again. Owner only. A pod that is not pending deletion is
   * answered as it stands.
   */
  app.delete("/pods/:name/deletion", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const at = now();
    if (podDeletionState(pod, at) === "deleted") return podDeleted(c);

    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const restored = pod.deletionRequestedAt === null ? pod : await store.setPodDeletion(pod.id, null);
    if (!restored) return notFound(c);

    const body: PodResponse = { pod: await buildPodSummary(store, restored, at) };
    return c.json(body);
  });

  app.get("/pods/:name/stats", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const span = statsPeriodFromQuery(c.req.query("season"), now());
    if (!span.ok) return invalid(c, span.fields);

    const roster = await store.listPlayers(pod.id);
    // The last bracket is one game's detail, so it stays with whoever may see the games.
    const canViewGames = accessFor(pod, await callerFor(c, pod, deps), now()).canViewGames;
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
    const players = await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards);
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
   * The pod record: counts and fun statistics over every season, or over the
   * season `?season=` names (`all` asks for every season again). Public, like
   * the statistics, and it names no date of play.
   */
  app.get("/pods/:name/overview", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    // Without a season the record covers every season, as it always has; `all` asks for the same.
    const rawSeason = c.req.query("season");
    const span: StatsPeriodResult = !rawSeason
      ? { ok: true, period: { kind: "all" } }
      : statsPeriodFromQuery(rawSeason, now());
    if (!span.ok) return invalid(c, span.fields);

    const at = now();
    const roster = await store.listPlayers(pod.id);
    const games =
      span.period.kind === "all"
        ? await store.listGames(pod.id)
        : await store.listGamesInRange(pod.id, span.period.season.startsOn, span.period.season.endsOn);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(games),
    ]);

    const players = await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards);
    const records = games.map((game) => buildGameRecord(game, cards));
    // The pod's trophies, and how many pods hold each of them, for the rarest plaque.
    const everyTrophy = await computePodTrophies(store, pod, at);
    // A season's record counts the trophies first earned in that season.
    const trophies =
      span.period.kind === "all" ? everyTrophy : trophiesEarnedIn(everyTrophy, span.period.season);

    const body: PodOverviewResponse = {
      overview: computePodOverview({ players, games: records, trophies }),
    };
    return c.json(body);
  });

  /**
   * The detailed statistics page over one season, or over every season
   * together. Public, except that a private pod's days of play stay with
   * whoever may see its games. `?season=` names a season, or `all` for every
   * season; a request that names none opens where the pod page opens: the
   * running season when the pod has played in it, and otherwise the season of
   * its latest game. The answer names the season it covers and carries the
   * same figures over every season beside them.
   */
  app.get("/pods/:name/statistics", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const at = now();
    const roster = await store.listPlayers(pod.id);
    const everyGame = await store.listGames(pod.id);
    const cards = await commanderCards(deps.commanders, [
      ...commanderIdsInPlayers(roster),
      ...commanderIdsInGames(everyGame),
    ]);

    const players = await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards);
    const everyRecord = everyGame.map((game) => buildGameRecord(game, cards));
    const includeNights = accessFor(pod, await callerFor(c, pod, deps), at).canViewGames;

    const rawSeason = c.req.query("season");
    const named: StatsPeriodResult | null =
      rawSeason === undefined || rawSeason === "" ? null : statsPeriodFromQuery(rawSeason, at);
    if (named && !named.ok) return invalid(c, named.fields);

    const inSeason = (season: Season) =>
      everyRecord.filter((record) => record.playedOn >= season.startsOn && record.playedOn <= season.endsOn);
    const running = currentSeason(at);
    const playedIn = (season: Season) =>
      everyRecord.some((record) => record.playedOn >= season.startsOn && record.playedOn <= season.endsOn);
    // With no season asked for, the page opens where the pod page opens: the running season when the
    // pod has played in it, and otherwise the season of its latest game. A pod without games opens on every season.
    const latestPlay = everyRecord.map((record) => record.playedOn).sort().at(-1);
    let chosen: StatsPeriod;
    if (named?.ok) chosen = named.period;
    else if (playedIn(running)) chosen = { kind: "season", season: running };
    else if (latestPlay === undefined) chosen = { kind: "all" };
    else {
      try {
        chosen = { kind: "season", season: seasonForDate(latestPlay) };
      } catch {
        chosen = { kind: "all" };
      }
    }
    const records = chosen.kind === "season" ? inSeason(chosen.season) : everyRecord;
    const compute = (games: GameRecord[]) => computePodStatistics({ players, games, includeNights });

    const body: PodStatisticsResponse = {
      statistics: compute(records),
      season: chosen.kind === "season" ? chosen.season.id : ALL_SEASONS,
      allTime: compute(everyRecord),
    };
    return c.json(body);
  });

  return app;
}
