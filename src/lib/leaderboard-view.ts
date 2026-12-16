/** The leaderboard's small pieces of arithmetic and wording. */
import { seasonLabel } from "@/lib/season-view";

export type LeaderboardScope = "all" | "season";

/** The API lists a pod from its fifth recorded game. */
export const LEADERBOARD_MIN_GAMES = 5;

/** `12`, `12.5`, with one decimal at most. */
export function formatPointsPerPlayer(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function leaderboardScopeLabel(scope: LeaderboardScope, seasonId: string | null): string {
  if (scope === "all") return "All time";
  return seasonId ? seasonLabel(seasonId) : "This season";
}

export function leaderboardEmptyNote(scope: LeaderboardScope): string {
  return scope === "all"
    ? `No pod has played ${LEADERBOARD_MIN_GAMES} games yet. The leaderboard opens when one does.`
    : `No pod has played ${LEADERBOARD_MIN_GAMES} games this season yet.`;
}
