/**
 * The wording of the board of pods and the shapes it is drawn in: the page
 * that ranks pods by their trophy points, cut into tiers, and the small
 * pieces of text it prints.
 */
import type { LeaderboardEntry, SeasonLook } from "@shared/api";
import { podTierFor, podTierLabel, podTierProgress, type PodTier } from "@shared/pod-tier";

import { seasonLabel } from "@/lib/season-view";
import { seasonTitleForId } from "@/lib/season-look";

export type LeaderboardScope = "all" | "season";

/** The board of pods, its page and its link in the top bar are all called this. */
export const PODS_BOARD_NAME = "The Best Pods";

/** The API lists a pod from its fifth recorded game. */
export const LEADERBOARD_MIN_GAMES = 5;

/** What the Tier column's Hint says about the ladder. */
export const TIER_HINT =
  "A pod's tier follows its points. The first two tiers span 100 points each, and every tier after them is twice as wide as the one before, so pods that score in the thousands still share a tier. The last tier is open.";

/** The board's scope in words, with the season's number first when it has one. */
export function leaderboardScopeLabel(scope: LeaderboardScope, seasonId: string | null, seasons: readonly SeasonLook[] = []): string {
  if (scope === "all") return "All time";
  return seasonId ? seasonTitleForId(seasonId, seasons, seasonLabel) : "This season";
}

/**
 * Why the board is short. It never calls itself "the leaderboard": that name
 * belongs to a pod's own standings.
 */
export function leaderboardEmptyNote(scope: LeaderboardScope): string {
  return scope === "all"
    ? `No pod has played ${LEADERBOARD_MIN_GAMES} games yet. The board opens when one does.`
    : `No pod has played ${LEADERBOARD_MIN_GAMES} games this season yet.`;
}

/** The board's caption for a screen reader, naming the period and the tier on show. */
export function boardCaption(scopeText: string, tier: PodTier | null): string {
  const period = scopeText.toLowerCase();
  return tier ? `Pods in ${podTierLabel(tier)}, ${period}, ranked by their trophy points` : `Pods ranked by their trophy points, ${period}`;
}

/** One tier's rows, in board order. */
export type TierGroup = {
  tier: PodTier;
  entries: LeaderboardEntry[];
};

/** The board cut into its tiers, highest tier first; each tier's pods stay in board order. */
export function tierGroups(pods: readonly LeaderboardEntry[]): TierGroup[] {
  const groups = new Map<number, LeaderboardEntry[]>();
  for (const entry of pods) {
    const tier = podTierFor(entry.points).tier;
    const list = groups.get(tier);
    if (list) list.push(entry);
    else groups.set(tier, [entry]);
  }
  return [...groups]
    .sort((first, second) => second[0] - first[0])
    .map(([, entries]) => ({ tier: podTierFor(entries[0]!.points), entries }));
}

/** Every tier that has a pod on the board, highest first, with how many pods stand in it. */
export function tierCounts(pods: readonly LeaderboardEntry[]): { tier: PodTier; pods: number }[] {
  return tierGroups(pods).map((group) => ({ tier: group.tier, pods: group.entries.length }));
}

/** The pods of one tier, in board order. */
export function podsInTier(pods: readonly LeaderboardEntry[], tier: number): LeaderboardEntry[] {
  return pods.filter((entry) => podTierFor(entry.points).tier === tier);
}

/**
 * Each pod's place among the pods of its own tier, by address. Pods with the
 * same points share a place, as they do on the whole board.
 */
export function tierRanks(pods: readonly LeaderboardEntry[]): Map<string, number> {
  const ranks = new Map<string, number>();
  for (const group of tierGroups(pods)) {
    let place = 0;
    let previous: number | null = null;
    group.entries.forEach((entry, index) => {
      if (entry.points !== previous) {
        place = index + 1;
        previous = entry.points;
      }
      ranks.set(entry.pod.name, place);
    });
  }
  return ranks;
}

/** A pod's place in its tier: its place there and how many pods the tier holds. */
export function placeInTier(
  pods: readonly LeaderboardEntry[],
  podName: string,
): { rank: number; of: number } | null {
  const entry = pods.find((candidate) => candidate.pod.name === podName);
  if (!entry) return null;
  return { rank: tierRanks(pods).get(podName) ?? 1, of: podsInTier(pods, podTierFor(entry.points).tier).length };
}

/**
 * The pod that leads an account's board: the first of the account's pods, in
 * the order My profile lists them, that is on the board. Null when none is.
 */
export function yourRankedPod(pods: readonly LeaderboardEntry[], yourNames: readonly string[]): LeaderboardEntry | null {
  for (const podName of yourNames) {
    const entry = pods.find((candidate) => candidate.pod.name === podName);
    if (entry) return entry;
  }
  return null;
}

/**
 * The names of the account's pods that are not on the board, in two groups:
 * those the site's administrator has hidden, which are said apart so their
 * owner is not told they are "not on the board yet", and all the others.
 */
export function podsOffTheBoard(
  memberships: readonly { pod: { name: string }; hiddenFromBoard: boolean }[],
  onBoard: ReadonlySet<string>,
): { hidden: string[]; notYet: string[] } {
  const hidden: string[] = [];
  const notYet: string[] = [];
  for (const membership of memberships) {
    if (onBoard.has(membership.pod.name)) continue;
    (membership.hiddenFromBoard ? hidden : notYet).push(membership.pod.name);
  }
  return { hidden, notYet };
}

/** What stands under a pod's tier bar: "60 points to Tier 6 · Deck Techs", or "Top tier". */
export function tierProgressText(points: number): string {
  const progress = podTierProgress(points);
  if (!progress.next || progress.toNext === null) return "Top tier";
  return `${progress.toNext.toLocaleString("en-US")} ${progress.toNext === 1 ? "point" : "points"} to ${podTierLabel(progress.next)}`;
}
