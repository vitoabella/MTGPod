/** The leaderboard's small pieces of wording. */
import { seasonLabel } from "@/lib/season-view";

export type LeaderboardScope = "all" | "season";

/** The API lists a pod from its fifth recorded game. */
export const LEADERBOARD_MIN_GAMES = 5;

export function leaderboardScopeLabel(scope: LeaderboardScope, seasonId: string | null): string {
  if (scope === "all") return "All time";
  return seasonId ? seasonLabel(seasonId) : "This season";
}

export function leaderboardEmptyNote(scope: LeaderboardScope): string {
  return scope === "all"
    ? `No pod has played ${LEADERBOARD_MIN_GAMES} games yet. The leaderboard opens when one does.`
    : `No pod has played ${LEADERBOARD_MIN_GAMES} games this season yet.`;
}
