/**
 * Searching, filtering and sorting a pod's game history.
 * The API uses these rules to answer a history request. They are pure, so
 * they can be tested without a server.
 */
import type { FlavorTag, GameRecord, PlayerSummary } from "./api";

export type GameSort =
  /** Day of play, latest first. */
  | "newest"
  | "oldest"
  /** Most turns first. */
  | "longest"
  | "fewest-turns"
  /** Closest games first. */
  | "closest"
  /** Most one-sided games first. */
  | "wildest";

export const GAME_SORTS: readonly GameSort[] = ["newest", "oldest", "longest", "fewest-turns", "closest", "wildest"];

export type GameFilter = {
  /** The season to show, or null for every season. */
  seasonId: string | null;
  /** Text to find in player names, commanders, flavor tags, the story of the win and the notes. */
  query: string;
  /** Only games this player sat down for, or null. */
  playerId: string | null;
  /** Only games with this flavor tag, or null. */
  flavor: FlavorTag | null;
  /** Only games that ended on this turn or later, or null. */
  minTurn: number | null;
  /** Only games that ended on this turn or earlier, or null. */
  maxTurn: number | null;
};

/** The filter that changes nothing: every season, every game, in the order they were recorded. */
export const NO_GAME_FILTER: GameFilter = {
  seasonId: null,
  query: "",
  playerId: null,
  flavor: null,
  minTurn: null,
  maxTurn: null,
};

function wordsOf(game: GameRecord, players: readonly PlayerSummary[]): string[] {
  const names: string[] = [];
  for (const seat of game.table) {
    const player = players.find((candidate) => candidate.id === seat.playerId);
    if (player) names.push(player.name);
    if (seat.commander) names.push(seat.commander.name);
  }
  names.push(...game.flavor);
  if (game.howWon) names.push(game.howWon);
  if (game.notes) names.push(game.notes);
  return names;
}

/** True when every word of the search text is found somewhere in the game, ignoring case. */
export function gameMatchesQuery(game: GameRecord, players: readonly PlayerSummary[], query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = wordsOf(game, players).join(" ").toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function filterGames(
  games: readonly GameRecord[],
  players: readonly PlayerSummary[],
  filter: GameFilter,
): GameRecord[] {
  return games.filter((game) => {
    if (filter.playerId && !game.table.some((seat) => seat.playerId === filter.playerId)) return false;
    if (filter.flavor && !game.flavor.includes(filter.flavor)) return false;
    if (filter.minTurn !== null && (game.turnCount === null || game.turnCount < filter.minTurn)) return false;
    if (filter.maxTurn !== null && (game.turnCount === null || game.turnCount > filter.maxTurn)) return false;
    return gameMatchesQuery(game, players, filter.query);
  });
}

/** How one-sided a game was, from 1 to 5. A game with no score sorts last. */
function oneSidedness(game: GameRecord): number | null {
  if (game.oneSidedness !== null) return game.oneSidedness;
  if (game.flavor.includes("One-sided win")) return 5;
  return null;
}

/** Games in the asked order. Games with nothing to sort by always come last. */
export function sortGames(games: readonly GameRecord[], sort: GameSort): GameRecord[] {
  const byRecorded = (a: GameRecord, b: GameRecord) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

  const sorted = [...games];
  switch (sort) {
    case "newest":
      return sorted.sort((a, b) => b.playedOn.localeCompare(a.playedOn) || byRecorded(a, b));
    case "oldest":
      return sorted.sort((a, b) => a.playedOn.localeCompare(b.playedOn) || -byRecorded(a, b));
    case "longest":
      return sorted.sort(
        (a, b) => (b.turnCount ?? -1) - (a.turnCount ?? -1) || b.playedOn.localeCompare(a.playedOn) || byRecorded(a, b),
      );
    case "fewest-turns":
      return sorted.sort(
        (a, b) => (a.turnCount ?? Infinity) - (b.turnCount ?? Infinity) || byRecorded(a, b),
      );
    case "closest":
      return sorted.sort(
        (a, b) => (oneSidedness(a) ?? Infinity) - (oneSidedness(b) ?? Infinity) || byRecorded(a, b),
      );
    case "wildest":
      return sorted.sort(
        (a, b) => (oneSidedness(b) ?? -1) - (oneSidedness(a) ?? -1) || byRecorded(a, b),
      );
  }
}
