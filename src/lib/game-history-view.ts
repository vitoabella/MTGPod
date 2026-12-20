/**
 * The game history's address and API query. The pure rules for matching and
 * sorting live in `shared/game-history.ts`; this file only turns the controls
 * into a URL, a `GameFilter`, and a `GameHistoryQuery`.
 */
import {
  GAME_SORTS,
  gameMatchesQuery,
  type GameFilter,
  type GameSort,
} from "@shared/game-history";
import {
  ALL_SEASONS,
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  type GameHistoryQuery,
  type GameRecord,
  type PlayerSummary,
} from "@shared/api";

import { formatGameDate, initialsFor } from "@/lib/pod-view";
import { seasonLabel } from "@/lib/season-view";
import { awardBadgeLabel } from "@/lib/trophy-view";

/**
 * Which seasons the game history covers. It follows the season the page shows
 * until the visitor picks another season, or every season, in the history's
 * own picker; the standings keep the page's season either way.
 */
export type HistorySeason = { kind: "page" } | { kind: "all" } | { kind: "one"; id: string };

export type HistoryChoices = {
  season: HistorySeason;
  query: string;
  /** A player who was at the table. */
  playerId: string | null;
  /** The player who won. */
  winnerId: string | null;
  /** The commander the winner played, by its card id. */
  winnerCommanderId: string | null;
  /** A commander that was at the table, whoever played it, by its card id. */
  commanderId: string | null;
  minTurn: number | null;
  maxTurn: number | null;
  minOneSidedness: number | null;
  maxOneSidedness: number | null;
  sort: GameSort;
};

export const DEFAULT_HISTORY_CHOICES: HistoryChoices = {
  season: { kind: "page" },
  query: "",
  playerId: null,
  winnerId: null,
  winnerCommanderId: null,
  commanderId: null,
  minTurn: null,
  maxTurn: null,
  minOneSidedness: null,
  maxOneSidedness: null,
  sort: "newest",
};

/** The history's season as the address and the picker spell it: `all`, a season id, or empty for the page's own. */
export function historySeasonScope(season: HistorySeason): string {
  if (season.kind === "all") return "all";
  return season.kind === "one" ? season.id : "";
}

/**
 * The history's season from the address or the picker. A season the pod does
 * not have is ignored, so the history falls back to the page's season.
 */
export function historySeasonFromScope(scope: string | null | undefined, seasons: readonly string[]): HistorySeason {
  if (scope === "all") return { kind: "all" };
  if (scope && seasons.includes(scope)) return { kind: "one", id: scope };
  return { kind: "page" };
}

/** The season the history reads: the chosen one, the page's own, or null for every season. All time on the page is every season. */
export function historySeasonId(choices: HistoryChoices, pageSeasonId: string): string | null {
  if (choices.season.kind === "all" || pageSeasonId === ALL_SEASONS) return null;
  if (choices.season.kind === "one") return choices.season.id;
  return pageSeasonId;
}

/** What the history calls the choice that shows every season together. */
export const EVERY_SEASON_LABEL = "Every season";

/** What the history calls the season on show: one season's label, or "Every season". */
export function historySeasonLabel(choices: HistoryChoices, pageSeason: { label: string } | null): string {
  if (choices.season.kind === "all") return EVERY_SEASON_LABEL;
  if (choices.season.kind === "one") return seasonLabel(choices.season.id);
  return pageSeason?.label ?? "";
}

export const GAME_SORT_LABELS: Record<GameSort, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  longest: "Most turns",
  "fewest-turns": "Fewest turns",
  closest: "Closest games",
  wildest: "Most one-sided",
};

function parseWhole(value: string | null, min: number, max: number): number | null {
  if (!value) return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    return null;
  }
  return number;
}

function parseTurn(value: string | null): number | null {
  return parseWhole(value, LIMITS.turnCountMin, LIMITS.turnCountMax);
}

function parseOneSidedness(value: string | null): number | null {
  return parseWhole(value, ONE_SIDEDNESS_MIN, ONE_SIDEDNESS_MAX);
}

/** A parameter that names one thing, or null when it is empty. */
function parseId(value: string | null): string | null {
  return value || null;
}

function isGameSort(value: string | null): value is GameSort {
  return value !== null && (GAME_SORTS as readonly string[]).includes(value);
}

/**
 * The history choices in the address. Everything missing takes the default.
 * `seasons` are the seasons the pod has: a history season outside them is not
 * kept.
 */
export function readHistoryChoices(params: URLSearchParams, seasons: readonly string[]): HistoryChoices {
  const query = params.get("q") ?? "";
  const sort = params.get("sort");
  return {
    season: historySeasonFromScope(params.get("scope"), seasons),
    query: query.slice(0, LIMITS.gameSearch),
    playerId: parseId(params.get("player")),
    winnerId: parseId(params.get("winner")),
    winnerCommanderId: parseId(params.get("winnerCommander")),
    commanderId: parseId(params.get("commander")),
    minTurn: parseTurn(params.get("minTurn")),
    maxTurn: parseTurn(params.get("maxTurn")),
    minOneSidedness: parseOneSidedness(params.get("minOneSidedness")),
    maxOneSidedness: parseOneSidedness(params.get("maxOneSidedness")),
    sort: isGameSort(sort) ? sort : "newest",
  };
}

/** The address with exactly these history choices, keeping the season and anything else. */
export function writeHistoryChoices(params: URLSearchParams, choices: HistoryChoices): URLSearchParams {
  const next = new URLSearchParams(params);

  const scope = historySeasonScope(choices.season);
  if (scope) next.set("scope", scope);
  else next.delete("scope");

  if (choices.query.trim()) next.set("q", choices.query);
  else next.delete("q");

  // The history no longer has a flavor filter, so an old link's parameter goes.
  next.delete("flavor");

  const named = [
    ["player", choices.playerId],
    ["winner", choices.winnerId],
    ["winnerCommander", choices.winnerCommanderId],
    ["commander", choices.commanderId],
    ["minTurn", choices.minTurn],
    ["maxTurn", choices.maxTurn],
    ["minOneSidedness", choices.minOneSidedness],
    ["maxOneSidedness", choices.maxOneSidedness],
  ] as const;
  for (const [name, value] of named) {
    if (value === null) next.delete(name);
    else next.set(name, String(value));
  }

  if (choices.sort !== "newest") next.set("sort", choices.sort);
  else next.delete("sort");

  return next;
}

/**
 * The page's season from the address, if it is one this pod has. All time is
 * always accepted, since it is not one season.
 */
export function readSeasonParam(params: URLSearchParams, available: readonly string[]): string | null {
  const season = params.get("season");
  if (season === ALL_SEASONS) return ALL_SEASONS;
  return season && available.includes(season) ? season : null;
}

/** The page's season address, with or without a chosen season. */
export function writeSeasonParam(params: URLSearchParams, seasonId: string | null): URLSearchParams {
  const next = new URLSearchParams(params);
  if (seasonId) next.set("season", seasonId);
  else next.delete("season");
  return next;
}

export function toGameFilter(choices: HistoryChoices, pageSeasonId: string): GameFilter {
  return {
    seasonId: historySeasonId(choices, pageSeasonId),
    query: choices.query,
    playerId: choices.playerId,
    winnerId: choices.winnerId,
    winnerCommanderId: choices.winnerCommanderId,
    commanderId: choices.commanderId,
    minTurn: choices.minTurn,
    maxTurn: choices.maxTurn,
    minOneSidedness: choices.minOneSidedness,
    maxOneSidedness: choices.maxOneSidedness,
  };
}

export function toGameHistoryQuery(choices: HistoryChoices, pageSeasonId: string): GameHistoryQuery {
  const filter = toGameFilter(choices, pageSeasonId);
  return {
    season: filter.seasonId,
    q: filter.query.trim() || undefined,
    playerId: filter.playerId ?? undefined,
    winnerId: filter.winnerId ?? undefined,
    winnerCommanderId: filter.winnerCommanderId ?? undefined,
    commanderId: filter.commanderId ?? undefined,
    minTurn: filter.minTurn ?? undefined,
    maxTurn: filter.maxTurn ?? undefined,
    minOneSidedness: filter.minOneSidedness ?? undefined,
    maxOneSidedness: filter.maxOneSidedness ?? undefined,
    sort: choices.sort,
  };
}

/**
 * True when a search, a filter or another sort narrows the history. The season
 * on show is not a filter: it is the history's own picker, and an empty season
 * says so in its own words.
 */
export function hasHistoryChoices(choices: HistoryChoices): boolean {
  return (
    choices.query.trim().length > 0 ||
    choices.playerId !== null ||
    choices.winnerId !== null ||
    choices.winnerCommanderId !== null ||
    choices.commanderId !== null ||
    choices.minTurn !== null ||
    choices.maxTurn !== null ||
    choices.minOneSidedness !== null ||
    choices.maxOneSidedness !== null ||
    choices.sort !== "newest"
  );
}

/* -------------------------------------------------------------------------- */
/* Paging, month headings and the rows that open by themselves                 */
/* -------------------------------------------------------------------------- */

/** How many games the history shows before "Show 5 more", and how many each press adds. */
export const HISTORY_PAGE_SIZE = 5;

/** The games the history draws at once. */
export function pageGames(games: readonly GameRecord[], shown: number): GameRecord[] {
  return games.slice(0, Math.max(0, shown));
}

export function moreGamesLabel(remaining: number): string {
  const step = Math.min(HISTORY_PAGE_SIZE, Math.max(0, remaining));
  return `Show ${step} more`;
}

export type MonthGroup = {
  /** YYYY-MM. */
  key: string;
  label: string;
  games: GameRecord[];
};

const FULL_MONTHS = [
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

/** "December 2026" from "2026-12". */
export function monthLabelOf(key: string): string {
  const [year, month] = key.split("-");
  const name = FULL_MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : key;
}

/** Games grouped by their month, in the order they arrive, with a readable label. */
export function groupGamesByMonth(games: readonly GameRecord[]): MonthGroup[] {
  const order: string[] = [];
  const groups = new Map<string, GameRecord[]>();
  for (const game of games) {
    const key = game.playedOn.slice(0, 7);
    const group = groups.get(key);
    if (group) {
      group.push(game);
    } else {
      groups.set(key, [game]);
      order.push(key);
    }
  }
  return order.map((key) => ({ key, label: monthLabelOf(key), games: groups.get(key) ?? [] }));
}

/** Only a list in date order has month headings that mean something. */
export function usesMonthHeadings(sort: GameSort): boolean {
  return sort === "newest" || sort === "oldest";
}

/**
 * The text a closed row prints. A search that only matches words outside this
 * text must open the row, so the match is never hidden.
 */
export function closedRowText(game: GameRecord, players: readonly PlayerSummary[]): string {
  const winner = players.find((player) => player.id === game.winnerId);
  const winnerCommander = game.table.find((seat) => seat.playerId === game.winnerId)?.commander ?? null;
  const opponents = game.table
    .filter((seat) => seat.playerId !== game.winnerId)
    .flatMap((seat) => {
      const player = players.find((candidate) => candidate.id === seat.playerId);
      return [player?.name, seat.commander?.name, player ? initialsFor(player.name) : null];
    });
  const turn = game.turnCount === null ? "Turn not recorded" : `turn ${game.turnCount}`;
  const awards = game.awards.slice(0, 3).map(awardBadgeLabel);

  return [formatGameDate(game.playedOn), winner?.name, winnerCommander?.name, ...opponents, turn, ...awards]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/**
 * True when the search matches this game only in its detail. Such a row opens
 * by itself so the visitor can see what matched.
 */
export function queryOpensDetail(game: GameRecord, players: readonly PlayerSummary[], query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0 || !gameMatchesQuery(game, players, query)) return false;
  const closed = closedRowText(game, players);
  return words.some((word) => !closed.includes(word));
}

