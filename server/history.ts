/**
 * Parsing a game-history request and turning games into the CSV export.
 * The filtering and sorting themselves are the pure rules in shared/game-history.ts.
 */
import { LIMITS, ONE_SIDEDNESS_MAX, ONE_SIDEDNESS_MIN, type CommanderCard, type GameAward } from "../shared/api";
import { GAME_SORTS, type GameFilter, type GameSort } from "../shared/game-history";
import { currentSeason, seasonById, seasonForDate } from "../shared/season";
import { trophyById } from "../shared/trophies";
import type { StoredGame, StoredPlayer } from "./store";
import type { FieldErrors } from "./validation";

export type HistoryRange = { from: string; to: string };

export type ParsedGameHistory = {
  filter: GameFilter;
  /** Null means the store's own order: newest recorded first. */
  sort: GameSort | null;
  /** Null means every season. */
  range: HistoryRange | null;
};

export type GameHistoryParse =
  | { ok: true; value: ParsedGameHistory }
  | { ok: false; fields: FieldErrors };

type QuerySource = { get(name: string): string | undefined };

function wholeNumber(
  raw: string | undefined,
  field: string,
  min: number,
  max: number,
  fields: FieldErrors,
): number | null {
  if (raw === undefined || raw === "") return null;
  if (!/^\d+$/.test(raw)) {
    fields[field] = `Use a whole number from ${min} to ${max}.`;
    return null;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    fields[field] = `Use a whole number from ${min} to ${max}.`;
    return null;
  }
  return value;
}

/** Reads the history query. An invalid parameter is named in `fields`. */
export function parseGameHistory(params: QuerySource, now: Date): GameHistoryParse {
  const fields: FieldErrors = {};

  const rawSeason = params.get("season");
  let seasonId: string | null = null;
  let range: HistoryRange | null = null;

  if (rawSeason === undefined || rawSeason === "") {
    const season = currentSeason(now);
    seasonId = season.id;
    range = { from: season.startsOn, to: season.endsOn };
  } else if (rawSeason === "all") {
    seasonId = null;
  } else {
    try {
      const season = seasonById(rawSeason);
      seasonId = season.id;
      range = { from: season.startsOn, to: season.endsOn };
    } catch {
      fields.season = 'Use a season id such as 2026-01, or "all".';
    }
  }

  const rawQuery = params.get("q");
  const query = rawQuery === undefined ? "" : rawQuery.trim();
  if (query.length > LIMITS.gameSearch) {
    fields.q = `Use at most ${LIMITS.gameSearch} characters.`;
  }

  const rawPlayer = params.get("player");
  const playerId = rawPlayer === undefined || rawPlayer === "" ? null : rawPlayer;

  const rawWinner = params.get("winner");
  const winnerId = rawWinner === undefined || rawWinner === "" ? null : rawWinner;

  const rawWinnerCommander = params.get("winnerCommander");
  const winnerCommanderId = rawWinnerCommander === undefined || rawWinnerCommander === "" ? null : rawWinnerCommander;

  const rawCommander = params.get("commander");
  const commanderId = rawCommander === undefined || rawCommander === "" ? null : rawCommander;

  const minTurn = wholeNumber(
    params.get("minTurn"),
    "minTurn",
    LIMITS.turnCountMin,
    LIMITS.turnCountMax,
    fields,
  );
  const maxTurn = wholeNumber(
    params.get("maxTurn"),
    "maxTurn",
    LIMITS.turnCountMin,
    LIMITS.turnCountMax,
    fields,
  );

  const minOneSidedness = wholeNumber(
    params.get("minOneSidedness"),
    "minOneSidedness",
    ONE_SIDEDNESS_MIN,
    ONE_SIDEDNESS_MAX,
    fields,
  );
  const maxOneSidedness = wholeNumber(
    params.get("maxOneSidedness"),
    "maxOneSidedness",
    ONE_SIDEDNESS_MIN,
    ONE_SIDEDNESS_MAX,
    fields,
  );

  const rawSort = params.get("sort");
  let sort: GameSort | null = null;
  if (rawSort !== undefined && rawSort !== "") {
    if (!(GAME_SORTS as readonly string[]).includes(rawSort)) {
      fields.sort = `Use one of: ${GAME_SORTS.join(", ")}.`;
    } else {
      sort = rawSort as GameSort;
    }
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    value: {
      filter: {
        seasonId,
        query,
        playerId,
        winnerId,
        winnerCommanderId,
        commanderId,
        minTurn,
        maxTurn,
        minOneSidedness,
        maxOneSidedness,
      },
      sort,
      range,
    },
  };
}

/** Guards a cell against being read as a spreadsheet formula, then quotes it. */
export function csvCell(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export type CsvGamesInput = {
  roster: readonly StoredPlayer[];
  games: readonly StoredGame[];
  cards: ReadonlyMap<string, CommanderCard>;
  awardsByGame: ReadonlyMap<string, GameAward[]>;
};

const CSV_HEADER = [
  "Game",
  "Date",
  "Season",
  "Turns",
  "Bracket",
  "Winner",
  "Table",
  "Commanders",
  "Turn 1 Sol Ring",
  "How it was won",
  "One-sidedness",
  "Notes",
  "Trophies",
  "Recorded at",
];

/** The pod's whole history as CSV, oldest day of play first. */
export function buildGamesCsv({ roster, games, cards, awardsByGame }: CsvGamesInput): string {
  const playerNames = new Map(roster.map((player) => [player.id, player.name]));
  const nameOf = (playerId: string) => playerNames.get(playerId) ?? playerId;
  const commanderName = (cardId: string) => cards.get(cardId)?.name ?? cardId;

  const ordered = [...games].sort(
    (first, second) =>
      first.playedOn.localeCompare(second.playedOn) ||
      first.createdAt.getTime() - second.createdAt.getTime() ||
      first.id.localeCompare(second.id),
  );

  const lines = [CSV_HEADER.map(csvCell).join(",")];

  for (const game of ordered) {
    const table = game.table.map((seat) => nameOf(seat.playerId)).join(" | ");
    const commanders = game.table
      .filter((seat) => seat.commanderCardId !== null)
      .map((seat) => `${nameOf(seat.playerId)}: ${commanderName(seat.commanderCardId ?? "")}`)
      .join(" | ");
    const trophies = (awardsByGame.get(game.id) ?? [])
      .map((award) => {
        const trophy = trophyById(award.trophyId);
        return `${trophy?.name ?? award.trophyId} (step ${award.tier})`;
      })
      .join(" | ");

    const solRingPlayers = game.table
      .filter((seat) => seat.turnOneSolRing)
      .map((seat) => nameOf(seat.playerId));
    // An old game's tag does not say who had the Sol Ring, only that someone did.
    const solRing =
      solRingPlayers.length > 0
        ? solRingPlayers.join(" | ")
        : game.flavor.includes("Turn 1 Sol Ring")
          ? "Player not recorded (old game tagged Turn 1 Sol Ring)"
          : "";

    const row = [
      game.id,
      game.playedOn,
      seasonForDate(game.playedOn).label,
      game.turnCount === null ? "" : String(game.turnCount),
      game.bracket === null ? "" : String(game.bracket),
      nameOf(game.winnerId),
      table,
      commanders,
      solRing,
      game.howWon ?? "",
      game.oneSidedness === null ? "" : String(game.oneSidedness),
      game.notes ?? "",
      trophies,
      game.createdAt.toISOString(),
    ];

    lines.push(row.map(csvCell).join(","));
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
