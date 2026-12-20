/**
 * The record-a-game form's values, independent of how it is drawn: building the
 * draft from a saved game, checking it before sending, and translating the API's
 * field paths into messages beside the right input.
 */
import {
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  type CommanderCard,
  type GameRecord,
  type PlayerDeck,
  type PlayerSummary,
  type SaveGameRequest,
} from "@shared/api";
import { cleanBracket, formatBracket, isBracket } from "@shared/bracket";
import { isIsoDate } from "@shared/season";

import { rootFieldPath } from "@/lib/api-fields";
import { todayIso } from "@/lib/pod-view";

export type SeatDraft = {
  playerId: string;
  /** Null means the game was recorded without a commander for this seat. */
  commander: CommanderCard | null;
  /** True when this player had a turn 1 Sol Ring in the game. */
  turnOneSolRing: boolean;
  /**
   * The deck the recorder picked for this seat, when they picked one of the
   * player's own decks. It names the seat's commander on the form only: a
   * game keeps the commander, never the deck.
   */
  deckId: string | null;
};

export type GameFormValues = {
  playedOn: string;
  seats: SeatDraft[];
  winnerId: string;
  howWon: string;
  /** "1" through "5", as the slider holds it. */
  oneSidedness: string;
  notes: string;
  /** The turn the game ended on, as a text input holds it. Empty for old games. */
  turnCount: string;
  /** The bracket the table played at: "1" to "5" with tenths, such as "2.7". */
  bracket: string;
};

export type GameFormErrors = Partial<
  Record<
    | "playedOn"
    | "table"
    | "winnerId"
    | "howWon"
    | "oneSidedness"
    | "notes"
    | "turnCount"
    | "bracket"
    | "form",
    string
  >
>;

export function blankGameForm(today: string = todayIso()): GameFormValues {
  return {
    playedOn: today,
    seats: [],
    winnerId: "",
    howWon: "",
    oneSidedness: "",
    notes: "",
    turnCount: "",
    bracket: "",
  };
}

/**
 * A new game's form with the bracket the pod played at last, so the slider
 * starts where the last game ended. Anything that is not a bracket leaves the
 * form as it is.
 */
export function withLastBracket(form: GameFormValues, lastBracket: number | null): GameFormValues {
  if (lastBracket === null || !isBracket(lastBracket)) return form;
  return { ...form, bracket: formatBracket(cleanBracket(lastBracket)) };
}

export function gameToForm(game: GameRecord): GameFormValues {
  return {
    playedOn: game.playedOn,
    // A saved game names commanders, not decks, so no seat starts on one of the player's decks.
    seats: game.table.map((seat) => ({
      playerId: seat.playerId,
      commander: seat.commander,
      turnOneSolRing: seat.turnOneSolRing,
      deckId: null,
    })),
    winnerId: game.winnerId,
    howWon: game.howWon ?? "",
    oneSidedness: game.oneSidedness === null ? "" : String(game.oneSidedness),
    notes: game.notes ?? "",
    // Games recorded before turns or brackets were kept open with an empty field, to be filled before the change can be saved.
    turnCount: game.turnCount === null ? "" : String(game.turnCount),
    // A PATCH replaces the whole game, so an edit must carry the bracket back.
    bracket: game.bracket === null ? "" : String(game.bracket),
  };
}

/** Add a player at the table, defaulting to the commander they usually play. */
export function addSeat(seats: readonly SeatDraft[], player: PlayerSummary): SeatDraft[] {
  if (seats.some((seat) => seat.playerId === player.id)) return [...seats];
  if (seats.length >= LIMITS.tableMax) return [...seats];
  return [...seats, { playerId: player.id, commander: player.commander, turnOneSolRing: false, deckId: null }];
}

/**
 * Change one seat's commander; null clears it. The Sol Ring mark stays with
 * the seat, and the seat leaves any deck it was on, as the commander no
 * longer belongs to one.
 */
export function setSeatCommander(
  seats: readonly SeatDraft[],
  playerId: string,
  commander: CommanderCard | null,
): SeatDraft[] {
  return seats.map((seat) => (seat.playerId === playerId ? { ...seat, commander, deckId: null } : seat));
}

/** Seat the player with one of their own decks: its commander, and the deck's name on the form. */
export function setSeatDeck(seats: readonly SeatDraft[], playerId: string, deck: PlayerDeck): SeatDraft[] {
  return seats.map((seat) =>
    seat.playerId === playerId ? { ...seat, commander: deck.commander, deckId: deck.id } : seat,
  );
}

/**
 * The deck a seat's commander was picked from, when the recorder picked one
 * of the player's decks and it is still one of theirs.
 */
export function seatDeck(seat: SeatDraft, player: PlayerSummary): PlayerDeck | null {
  if (seat.deckId === null) return null;
  return player.decks.find((deck) => deck.id === seat.deckId) ?? null;
}

/** Set one seat's turn 1 Sol Ring mark, leaving the rest of the seat alone. */
export function setSeatTurnOneSolRing(
  seats: readonly SeatDraft[],
  playerId: string,
  turnOneSolRing: boolean,
): SeatDraft[] {
  return seats.map((seat) => (seat.playerId === playerId ? { ...seat, turnOneSolRing } : seat));
}

export function validateGameForm(values: GameFormValues, today: string = todayIso()): GameFormErrors {
  const errors: GameFormErrors = {};

  if (!values.playedOn) {
    errors.playedOn = "Pick the date the game was played.";
  } else if (!isIsoDate(values.playedOn)) {
    errors.playedOn = "That date does not exist. Check the day and the month.";
  } else if (values.playedOn > today) {
    errors.playedOn = "A game cannot be recorded before it is played. Pick today or an earlier date.";
  }

  if (values.seats.length < LIMITS.tableMin) {
    errors.table = `Put at least ${LIMITS.tableMin} players at the table.`;
  } else if (values.seats.length > LIMITS.tableMax) {
    errors.table = `A table holds at most ${LIMITS.tableMax} players.`;
  } else if (new Set(values.seats.map((seat) => seat.playerId)).size !== values.seats.length) {
    errors.table = "Each player can sit at the table once.";
  }

  if (!values.winnerId) {
    errors.winnerId = "Pick who won the game.";
  } else if (!values.seats.some((seat) => seat.playerId === values.winnerId)) {
    errors.winnerId = "The winner has to be one of the players at the table.";
  }

  if (values.howWon.trim().length > LIMITS.howWon) {
    errors.howWon = `Keep how the game was won to ${LIMITS.howWon} characters.`;
  }

  if (values.oneSidedness === "") {
    errors.oneSidedness = "Pick how one-sided the game was.";
  } else {
    const score = Number(values.oneSidedness);
    if (!Number.isInteger(score) || score < ONE_SIDEDNESS_MIN || score > ONE_SIDEDNESS_MAX) {
      errors.oneSidedness = `Pick a score from ${ONE_SIDEDNESS_MIN} to ${ONE_SIDEDNESS_MAX}.`;
    }
  }

  if (values.notes.trim().length > LIMITS.notes) {
    errors.notes = `Keep notes to ${LIMITS.notes} characters.`;
  }

  if (!values.turnCount.trim()) {
    errors.turnCount = "Enter the turn the game ended on.";
  } else {
    const turn = Number(values.turnCount);
    if (!Number.isInteger(turn) || turn < LIMITS.turnCountMin || turn > LIMITS.turnCountMax) {
      errors.turnCount = `Enter a whole turn from ${LIMITS.turnCountMin} to ${LIMITS.turnCountMax}.`;
    }
  }

  if (values.bracket === "") {
    errors.bracket = "Pick the bracket the table played at.";
  } else if (!isBracket(Number(values.bracket))) {
    errors.bracket = `Use a number from ${LIMITS.bracketMin} to ${LIMITS.bracketMax} in steps of ${LIMITS.bracketStep}.`;
  }

  return errors;
}

export function hasErrors(errors: GameFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function formToSaveGame(values: GameFormValues): SaveGameRequest {
  const howWon = values.howWon.trim();
  const notes = values.notes.trim();
  const score = Number(values.oneSidedness);

  return {
    playedOn: values.playedOn,
    winnerId: values.winnerId,
    table: values.seats.map((seat) => ({
      playerId: seat.playerId,
      commanderCardId: seat.commander?.id ?? null,
      turnOneSolRing: seat.turnOneSolRing,
    })),
    howWon: howWon ? howWon : null,
    // The form refuses to send a game without a score or a bracket, so both parse here.
    oneSidedness: Number.isFinite(score) ? score : 0,
    notes: notes ? notes : null,
    turnCount: Number(values.turnCount),
    bracket: cleanBracket(Number(values.bracket)),
  };
}

const FIELD_TARGETS: Record<string, keyof GameFormErrors> = {
  playedOn: "playedOn",
  date: "playedOn",
  table: "table",
  playerId: "table",
  winnerId: "winnerId",
  howWon: "howWon",
  oneSidedness: "oneSidedness",
  notes: "notes",
  turnCount: "turnCount",
  bracket: "bracket",
};

/** Map paths like `table[0].commanderCardId` or `table.0.playerId` onto the form's own fields. */
export function mapApiFieldErrors(fields: Record<string, string> | undefined): GameFormErrors {
  const errors: GameFormErrors = {};
  for (const [path, message] of Object.entries(fields ?? {})) {
    const key = FIELD_TARGETS[rootFieldPath(path)];
    if (!key || errors[key]) continue;
    errors[key] = message;
  }
  return errors;
}
