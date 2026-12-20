/**
 * What the pod record prints. The figures come from `computePodOverview`; these
 * helpers decide the words and the rounding, so a screen never shows "NaN%",
 * a misleading zero or a rarity count while too few pods are ranked.
 */
import { LIMITS } from "@shared/api";
import type { BestWinRate, MostWins, WinRun } from "@shared/stats";

import { seasonByIdOrNull } from "@/lib/season-view";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** "1st", "2nd", "3rd", "4th", "11th", "22nd". */
export function ordinal(value: number): string {
  const whole = Math.trunc(value);
  const lastTwo = Math.abs(whole) % 100;
  const last = Math.abs(whole) % 10;
  if (lastTwo >= 11 && lastTwo <= 13) return `${whole}th`;
  if (last === 1) return `${whole}st`;
  if (last === 2) return `${whole}nd`;
  if (last === 3) return `${whole}rd`;
  return `${whole}th`;
}

/** The mean bracket to one decimal, or null when no game has one. */
export function formatAverageBracket(value: number | null): string | null {
  return value === null || !Number.isFinite(value) ? null : value.toFixed(1);
}

/** The line under the average bracket cell. */
export function averageBracketLine(bracketGames: number): string {
  if (bracketGames <= 0) return "Not recorded yet";
  return `From ${bracketGames} ${bracketGames === 1 ? "game" : "games"} with a bracket`;
}

/** "Since January 2025", from the pod's oldest season id. Null when there is none. */
export function firstSeasonLine(firstSeason: string | null): string | null {
  if (!firstSeason) return null;
  const season = seasonByIdOrNull(firstSeason);
  const year = firstSeason.slice(0, 4);
  const monthIndex = Number(firstSeason.slice(5, 7)) - 1;
  const month = MONTH_NAMES[monthIndex];
  if (!season || !month) return null;
  return `Since ${month} ${year}`;
}

/** The most wins figure keeps the player's wins as the numeral and adds the share. */
export function mostWinsLine(most: MostWins): string {
  return `${Math.round(most.share * 100)}% of all wins`;
}

/** The pod's place among pods. */
export type PodPlace = { rank: number; pods: number };

/**
 * A place among pods as a percentile from the top: third of twenty pods is
 * the top 15 percent. Rounded up to a whole percent, and never shown as the
 * top zero.
 */
export function percentileFromTop(rank: number, pods: number): number {
  if (pods <= 0 || rank <= 0) return 100;
  return Math.min(100, Math.max(1, Math.ceil((rank / pods) * 100)));
}

/**
 * The pod's place among pods: its percentile from the top as the figure and
 * its rank as the note under it, or the five-game floor while it is not on
 * the board.
 */
export function podPlaceCell(place: PodPlace | null): { percent: number | null; line: string } {
  if (place) {
    return {
      percent: percentileFromTop(place.rank, place.pods),
      line: `${ordinal(place.rank)} of ${place.pods} ${place.pods === 1 ? "pod" : "pods"}`,
    };
  }
  return { percent: null, line: `Needs ${LIMITS.rankedPodGames} games to rank` };
}

/** "Priya · 40%", or the ten-game floor. */
export function topWinRateText(name: string | null, best: BestWinRate | null): string {
  if (!name || !best) return `Needs ${LIMITS.topWinRateGames} games`;
  return `${name} · ${Math.round(best.rate * 100)}%`;
}

/** "Alex · 4", or the three-win floor. */
export function longestRunText(name: string | null, run: WinRun | null): string {
  if (!name || !run) return `Needs ${LIMITS.winRunGames} wins in a row`;
  return `${name} · ${run.wins}`;
}

/**
 * "Held by 2 of 14 pods", or null while fewer than `LIMITS.rarityMinPods` pods
 * are ranked: the count would say nothing useful then.
 */
export function rarityText(podCount: number | null, rankedPods: number): string | null {
  if (podCount === null || rankedPods < LIMITS.rarityMinPods) return null;
  return `Held by ${podCount} of ${rankedPods} ${rankedPods === 1 ? "pod" : "pods"}`;
}
