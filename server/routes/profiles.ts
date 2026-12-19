import { Hono } from "hono";

import { DEFAULT_PLAYER_CARD } from "../../shared/api";
import { accountIdFor, displayNameProblem, hashtagProblem } from "../../shared/account-name";
import { progressFor } from "../../shared/level";
import {
  extendedStatsVisibleFor,
  profileVisibleFor,
  type ProfilePod,
  type ProfileViewer,
  type PublicProfile,
  type PublicProfileResponse,
} from "../../shared/public-profile";
import { combineRecords, computePlayerOverview, recordOf } from "../../shared/stats";
import { accountSettingsOf, type Store } from "../store";
import {
  accountCardsFor,
  accountProgressFor,
  buildGameRecord,
  buildPlayerSummary,
  buildPodSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
} from "../views";
import { notFound, privateProfile, type RouteDeps } from "./support";

/** Every pod an account is in: those it has a role in and those where it has claimed a name. */
async function podsOfAccount(store: Store, userId: string): Promise<Set<string>> {
  const [memberships, claimed] = await Promise.all([
    store.membershipsForUser(userId),
    store.playersClaimedBy(userId),
  ]);
  return new Set([
    ...memberships.map((member) => member.podId),
    ...claimed.map((player) => player.podId),
  ]);
}

/** True when the two accounts are both in one pod, each with a role or a claimed name there. */
async function shareAPod(store: Store, first: string, second: string): Promise<boolean> {
  const [firstPods, secondPods] = await Promise.all([podsOfAccount(store, first), podsOfAccount(store, second)]);
  for (const podId of firstPods) {
    if (secondPods.has(podId)) return true;
  }
  return false;
}

/**
 * Who the visitor is to the account whose profile is read: nobody, or a
 * signed-in account and whether it is that account or plays in one of its
 * pods. The pods are only read when a setting makes them matter.
 */
async function viewerOf(
  deps: RouteDeps,
  headers: Headers,
  userId: string,
  needsPods: boolean,
): Promise<ProfileViewer> {
  const viewer = await deps.accounts.sessionUser(headers);
  if (!viewer) return null;
  if (viewer.id === userId) return { isSelf: true, sharesPod: false };
  const sharesPod = needsPods && (await shareAPod(deps.store, viewer.id, userId));
  return { isSelf: false, sharesPod };
}

/**
 * An account's public profile, at `/api/u/:displayName/:hashtag`. It is not
 * attached to any pod: it gathers the names the account has claimed in every
 * pod and counts their games together and pod by pod. It carries only what a
 * pod's own public pages already show: no email, no role and no member list.
 * A private pod's game log stays private; its standings, and so this player's
 * games and wins there, were already public.
 *
 * The account's settings decide who may open it, whether it lists the pods,
 * and who may see the extended stats (the record in each pod). The account
 * itself always sees all of it.
 */
export function createPublicProfileRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/u/:displayName/:hashtag", async (c) => {
    const displayName = c.req.param("displayName").trim();
    const hashtag = c.req.param("hashtag").trim();
    // An address that could not belong to an account is answered like one that does not.
    if (displayNameProblem(displayName) ?? hashtagProblem(hashtag)) return notFound(c);

    // The ID is unique ignoring case, and so is the address: the lookup does the matching.
    const user = await deps.accounts.userByAccountId(accountIdFor(displayName, hashtag));
    if (!user) return notFound(c);
    const identity = await deps.accounts.identity(user.id);
    if (!identity) return notFound(c);

    const claimed = await store.playersClaimedBy(user.id);
    const pods = await store.findPodsByIds([...new Set(claimed.map((player) => player.podId))]);

    const rows: ProfilePod[] = [];
    // Newest pod first, whether the account joined it or only claimed a name there.
    for (const pod of [...pods].sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())) {
      const player = claimed.find((entry) => entry.podId === pod.id);
      if (!player) continue;

      const [roster, games] = await Promise.all([store.listPlayers(pod.id), store.listGames(pod.id)]);
      const cards = await commanderCards(deps.commanders, [
        ...commanderIdsInPlayers(roster),
        ...commanderIdsInGames(games),
      ]);
      const savedCards = await accountCardsFor(store, roster);
      const progress = await accountProgressFor(store, deps.accounts, roster);
      const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);
      const players = roster.map((entry) => buildPlayerSummary(entry, cards, savedCards, progress, firstPlayedOn));
      const summary = players.find((entry) => entry.id === player.id);
      if (!summary) continue;

      rows.push({
        pod: await buildPodSummary(store, pod, now()),
        player: summary,
        players,
        // The record covers every season of the pod, like the player's page.
        record: recordOf(
          computePlayerOverview(summary, players, games.map((game) => buildGameRecord(game, cards))),
        ),
      });
    }

    const totals = combineRecords(rows.flatMap((row) => (row.record ? [row.record] : [])));
    const [points, trophyCounts, savedCard] = await Promise.all([
      store.accountPoints([user.id]),
      store.accountTrophyCounts([user.id]),
      store.findAccountCard(user.id),
    ]);
    const trophies = trophyCounts.get(user.id) ?? 0;

    // The settings are the account's own until it changes them: a profile
    // open to everyone, listing its pods, with its extended stats (the record
    // in each pod) for everyone. The account itself always sees all of it;
    // the card's own figures always stay, as a pod's standings already show
    // them.
    const settings = accountSettingsOf(await store.findAccountSettings(user.id));
    const needsPods = settings.profileVisibility === "pods" || settings.statsVisibility === "pods";
    // Who is asking only matters once a setting leaves someone out.
    const needsViewer =
      needsPods || settings.statsVisibility !== "everyone" || !settings.showPods;
    const viewer = needsViewer ? await viewerOf(deps, c.req.raw.headers, user.id, needsPods) : null;
    if (!profileVisibleFor(settings.profileVisibility, viewer)) return privateProfile(c);

    const extendedStats = extendedStatsVisibleFor(settings.statsVisibility, viewer);
    const podsShown = settings.showPods || viewer?.isSelf === true;

    const profile: PublicProfile = {
      identity,
      progress: progressFor(points.get(user.id) ?? 0, {
        accountId: identity.accountId,
        displayName: identity.displayName,
        games: totals.games,
        wins: totals.wins,
        trophies,
      }),
      card: savedCard?.card ?? DEFAULT_PLAYER_CARD,
      totals,
      extendedStats,
      podsShown,
      // A visitor who may not see the extended stats gets the pods without
      // their records, and one who may not see the pods gets none.
      pods: !podsShown ? [] : extendedStats ? rows : rows.map((row) => ({ ...row, record: null })),
    };

    const body: PublicProfileResponse = { profile };
    return c.json(body);
  });

  return app;
}
