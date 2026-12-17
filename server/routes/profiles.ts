import { Hono } from "hono";

import { DEFAULT_PLAYER_CARD } from "../../shared/api";
import { accountIdFor, displayNameProblem, hashtagProblem } from "../../shared/account-name";
import { progressFor } from "../../shared/level";
import type { ProfilePod, PublicProfile, PublicProfileResponse } from "../../shared/public-profile";
import { combineRecords, computePlayerOverview, recordOf } from "../../shared/stats";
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
import { notFound, type RouteDeps } from "./support";

/**
 * An account's public profile, at `/api/u/:displayName/:hashtag`. It is not
 * attached to any pod: it gathers the names the account has claimed in every
 * pod and counts their games together and pod by pod. It is public, and it
 * carries only what a pod's own public pages already show: no email, no role
 * and no member list. A private pod's game log stays private; its standings,
 * and so this player's games and wins there, were already public.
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
      const players = roster.map((entry) => buildPlayerSummary(entry, cards, savedCards, progress));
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
      pods: rows,
    };

    const body: PublicProfileResponse = { profile };
    return c.json(body);
  });

  return app;
}
