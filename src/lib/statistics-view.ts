/**
 * The statistics page's choices, kept out of its components so they can be
 * tested without drawing anything: how its two ranked boards are sorted, and
 * which season it shows.
 */
import { ALL_SEASONS } from "@shared/api";
import { currentSeason } from "@shared/season";

/** The address parameter that names the season on show: `all`, or a season id such as "2027-09". */
export const SEASON_PARAM = "season";
/** The address parameters that name how the two ranked boards are sorted. */
export const COMMANDERS_SORT_PARAM = "commanders";
export const PLAYERS_SORT_PARAM = "players";

/** The ways a ranked board may be sorted. The Wilson score is the ranking itself. */
export const RANK_SORTS = ["score", "wins", "games", "rate", "name"] as const;

export type RankSort = (typeof RANK_SORTS)[number];

/** The sort choices, as the dropdown lists them. */
export const RANK_SORT_OPTIONS: readonly { value: RankSort; label: string }[] = [
  { value: "score", label: "Wilson score" },
  { value: "wins", label: "Wins" },
  { value: "games", label: "Games" },
  { value: "rate", label: "Win rate" },
  { value: "name", label: "Name" },
];

/** The sort an address names, or the ranking when it names none or something unknown. */
export function readRankSort(value: string | null | undefined): RankSort {
  return RANK_SORTS.find((sort) => sort === value) ?? "score";
}

/** A row either ranked board sorts: a commander's or a player's record. */
export type RankedRecord = {
  name: string;
  wins: number;
  games: number;
  rate: number;
  score: number;
};

/**
 * The order a sort gives. Each figure stands most first; a tie falls back to
 * the ranking (the Wilson score, then games, then name), so a sort never
 * leaves two rows in an order the next visit would change.
 */
export function compareRanked(sort: RankSort): (first: RankedRecord, second: RankedRecord) => number {
  const byName = (first: RankedRecord, second: RankedRecord) => first.name.localeCompare(second.name);
  const byRank = (first: RankedRecord, second: RankedRecord) =>
    second.score - first.score || second.games - first.games || byName(first, second);

  switch (sort) {
    case "wins":
      return (first, second) => second.wins - first.wins || byRank(first, second);
    case "games":
      return (first, second) => second.games - first.games || byRank(first, second);
    case "rate":
      return (first, second) => second.rate - first.rate || second.games - first.games || byName(first, second);
    case "name":
      return byName;
    default:
      return byRank;
  }
}

/**
 * The season an address names, when it is one the calendar knows: `all`, or a
 * season id. Null for anything else, which the page treats as no choice.
 */
export function readSeasonParam(value: string | null | undefined): string | null {
  if (value === ALL_SEASONS) return value;
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

/** The seasons a pod has played in, which is all the page's choice of season needs. */
type PlayedSeasons = { readonly seasons: readonly { seasonId: string }[] };

/**
 * The season the page opens on when its address names none: the same season
 * the pod page opens on, so the two agree. That is the running season when
 * the pod has played in it, and otherwise the pod's most recent season; a pod
 * without games opens on every season together.
 */
export function defaultStatisticsSeason(allTime: PlayedSeasons, now: Date = new Date()): string {
  const running = currentSeason(now).id;
  if (allTime.seasons.some((season) => season.seasonId === running)) return running;
  // The seasons are newest first.
  return allTime.seasons[0]?.seasonId ?? ALL_SEASONS;
}

/** True when the season on show is one the pod's figures can be drawn for. */
export function seasonIsKnown(allTime: PlayedSeasons, season: string): boolean {
  return season === ALL_SEASONS || allTime.seasons.some((known) => known.seasonId === season);
}
