/**
 * The game history's address and API query. The pure rules for matching and
 * sorting live in `shared/game-history.ts`; this file only turns the controls
 * into a URL, a `GameFilter`, and a `GameHistoryQuery`.
 */
import {
  GAME_SORTS,
  type GameFilter,
  type GameSort,
} from "@shared/game-history";
import {
  LIMITS,
  isFlavorTag,
  type FlavorTag,
  type GameHistoryQuery,
} from "@shared/api";

export type HistoryChoices = {
  allSeasons: boolean;
  query: string;
  playerId: string | null;
  flavor: FlavorTag | null;
  minTurn: number | null;
  maxTurn: number | null;
  sort: GameSort;
};

export const DEFAULT_HISTORY_CHOICES: HistoryChoices = {
  allSeasons: false,
  query: "",
  playerId: null,
  flavor: null,
  minTurn: null,
  maxTurn: null,
  sort: "newest",
};

export const GAME_SORT_LABELS: Record<GameSort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  longest: "Most turns",
  "fewest-turns": "Fewest turns",
  closest: "Closest games",
  wildest: "Most one-sided",
};

function parseTurn(value: string | null): number | null {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < LIMITS.turnCountMin || number > LIMITS.turnCountMax) {
    return null;
  }
  return number;
}

function isGameSort(value: string | null): value is GameSort {
  return value !== null && (GAME_SORTS as readonly string[]).includes(value);
}

/** The history choices in the address. Everything missing takes the default. */
export function readHistoryChoices(params: URLSearchParams): HistoryChoices {
  const query = params.get("q") ?? "";
  const flavor = params.get("flavor");
  const sort = params.get("sort");
  return {
    allSeasons: params.get("scope") === "all",
    query: query.slice(0, LIMITS.gameSearch),
    playerId: params.get("player") || null,
    flavor: flavor && isFlavorTag(flavor) ? flavor : null,
    minTurn: parseTurn(params.get("minTurn")),
    maxTurn: parseTurn(params.get("maxTurn")),
    sort: isGameSort(sort) ? sort : "newest",
  };
}

/** The address with exactly these history choices, keeping the season and anything else. */
export function writeHistoryChoices(params: URLSearchParams, choices: HistoryChoices): URLSearchParams {
  const next = new URLSearchParams(params);

  if (choices.allSeasons) next.set("scope", "all");
  else next.delete("scope");

  if (choices.query.trim()) next.set("q", choices.query);
  else next.delete("q");

  if (choices.playerId) next.set("player", choices.playerId);
  else next.delete("player");

  if (choices.flavor) next.set("flavor", choices.flavor);
  else next.delete("flavor");

  if (choices.minTurn !== null) next.set("minTurn", String(choices.minTurn));
  else next.delete("minTurn");

  if (choices.maxTurn !== null) next.set("maxTurn", String(choices.maxTurn));
  else next.delete("maxTurn");

  if (choices.sort !== "newest") next.set("sort", choices.sort);
  else next.delete("sort");

  return next;
}

/** The page's season from the address, if it is one this pod has. */
export function readSeasonParam(params: URLSearchParams, available: readonly string[]): string | null {
  const season = params.get("season");
  return season && available.includes(season) ? season : null;
}

/** The page's season address, with or without a chosen season. */
export function writeSeasonParam(params: URLSearchParams, seasonId: string | null): URLSearchParams {
  const next = new URLSearchParams(params);
  if (seasonId) next.set("season", seasonId);
  else next.delete("season");
  return next;
}

export function toGameFilter(choices: HistoryChoices, seasonId: string): GameFilter {
  return {
    seasonId: choices.allSeasons ? null : seasonId,
    query: choices.query,
    playerId: choices.playerId,
    flavor: choices.flavor,
    minTurn: choices.minTurn,
    maxTurn: choices.maxTurn,
  };
}

export function toGameHistoryQuery(choices: HistoryChoices, seasonId: string): GameHistoryQuery {
  const filter = toGameFilter(choices, seasonId);
  return {
    season: filter.seasonId,
    q: filter.query.trim() || undefined,
    playerId: filter.playerId ?? undefined,
    flavor: filter.flavor ?? undefined,
    minTurn: filter.minTurn ?? undefined,
    maxTurn: filter.maxTurn ?? undefined,
    sort: choices.sort,
  };
}

export function hasHistoryChoices(choices: HistoryChoices): boolean {
  return (
    choices.allSeasons ||
    choices.query.trim().length > 0 ||
    choices.playerId !== null ||
    choices.flavor !== null ||
    choices.minTurn !== null ||
    choices.maxTurn !== null ||
    choices.sort !== "newest"
  );
}
