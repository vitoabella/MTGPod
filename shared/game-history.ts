/**
 * Searching, filtering and sorting a pod's game history.
 * The API uses these rules to answer a history request. They are pure, so
 * they can be tested without a server.
 */
import type { GameRecord, PlayerSummary } from "./api";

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
  /** Text to find in player names, commanders, the story of the win and the notes. */
  query: string;
  /** Only games this player sat down for, or null. */
  playerId: string | null;
  /** Only games this player won, or null. */
  winnerId: string | null;
  /** Only games the winner played this commander in, or null. */
  winnerCommanderId: string | null;
  /** Only games this commander was at the table in, whoever played it, or null. */
  commanderId: string | null;
  /** Only games that ended on this turn or later, or null. */
  minTurn: number | null;
  /** Only games that ended on this turn or earlier, or null. */
  maxTurn: number | null;
  /** Only games at least this one-sided (1 to 5), or null. */
  minOneSidedness: number | null;
  /** Only games at most this one-sided (1 to 5), or null. */
  maxOneSidedness: number | null;
};

/** The filter that changes nothing: every season, every game, in the order they were recorded. */
export const NO_GAME_FILTER: GameFilter = {
  seasonId: null,
  query: "",
  playerId: null,
  winnerId: null,
  winnerCommanderId: null,
  commanderId: null,
  minTurn: null,
  maxTurn: null,
  minOneSidedness: null,
  maxOneSidedness: null,
};

function wordsOf(game: GameRecord, players: readonly PlayerSummary[]): string[] {
  const names: string[] = [];
  for (const seat of game.table) {
    const player = players.find((candidate) => candidate.id === seat.playerId);
    if (player) names.push(player.name);
    if (seat.commander) names.push(seat.commander.name);
  }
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

/** The commander a player used in a game, by its card id, or null when they had none or were not there. */
function commanderIdOf(game: GameRecord, playerId: string): string | null {
  return game.table.find((seat) => seat.playerId === playerId)?.commander?.id ?? null;
}

/**
 * How one-sided a game was, from 1 to 5. A game with no score has none. An
 * old game that carries only the old "One-sided win" tag counts as a 5.
 */
export function gameOneSidedness(game: GameRecord): number | null {
  if (game.oneSidedness !== null) return game.oneSidedness;
  if (game.flavor.includes("One-sided win")) return 5;
  return null;
}

export function filterGames(
  games: readonly GameRecord[],
  players: readonly PlayerSummary[],
  filter: GameFilter,
): GameRecord[] {
  return games.filter((game) => {
    if (filter.playerId && !game.table.some((seat) => seat.playerId === filter.playerId)) return false;
    if (filter.winnerId && game.winnerId !== filter.winnerId) return false;
    if (filter.winnerCommanderId && commanderIdOf(game, game.winnerId) !== filter.winnerCommanderId) return false;
    if (filter.commanderId && !game.table.some((seat) => seat.commander?.id === filter.commanderId)) return false;
    if (filter.minTurn !== null && (game.turnCount === null || game.turnCount < filter.minTurn)) return false;
    if (filter.maxTurn !== null && (game.turnCount === null || game.turnCount > filter.maxTurn)) return false;
    // A game with no one-sidedness score is left out of a range, as a game with no turn is.
    const oneSidedness = gameOneSidedness(game);
    if (filter.minOneSidedness !== null && (oneSidedness === null || oneSidedness < filter.minOneSidedness)) {
      return false;
    }
    if (filter.maxOneSidedness !== null && (oneSidedness === null || oneSidedness > filter.maxOneSidedness)) {
      return false;
    }
    return gameMatchesQuery(game, players, filter.query);
  });
}

/**
 * Games in the asked order. Games with nothing to sort by always come last.
 * Games played on the same day keep the order they were recorded in: for
 * "newest", the one recorded last comes first, and for "oldest", the one
 * recorded first. A game that shares its recording time with another is
 * told apart by its id, so the order never depends on how they were read.
 */
export function sortGames(games: readonly GameRecord[], sort: GameSort): GameRecord[] {
  const byRecorded = (a: GameRecord, b: GameRecord) =>
    b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);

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
        (a, b) => (gameOneSidedness(a) ?? Infinity) - (gameOneSidedness(b) ?? Infinity) || byRecorded(a, b),
      );
    case "wildest":
      return sorted.sort(
        (a, b) => (gameOneSidedness(b) ?? -1) - (gameOneSidedness(a) ?? -1) || byRecorded(a, b),
      );
  }
}
