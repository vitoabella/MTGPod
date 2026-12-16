/**
 * The wording of the board of pods: the page that ranks pods by their own
 * trophy points, and the small pieces of text it prints.
 */
import { seasonLabel } from "@/lib/season-view";

export type LeaderboardScope = "all" | "season";

/** The board of pods, its page and its link in the top bar are all called this. */
export const PODS_BOARD_NAME = "Pods";

/** The API lists a pod from its fifth recorded game. */
export const LEADERBOARD_MIN_GAMES = 5;

export function leaderboardScopeLabel(scope: LeaderboardScope, seasonId: string | null): string {
  if (scope === "all") return "All time";
  return seasonId ? seasonLabel(seasonId) : "This season";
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
