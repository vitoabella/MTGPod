/**
 * A game's bracket is a number from 1.0 to 5.0 that moves in tenths. The five
 * whole numbers are the brackets Wizards of the Coast names. A table usually
 * sits between two of them, at 2.7 or 3.4, so the number keeps the tenths.
 *
 * This file is shared by the API and the web app, so both agree on which
 * numbers are brackets and which named bracket a game counts toward.
 */
import { LIMITS } from "./api";
import type { GameRecord } from "./api";

/** How many bracket steps make one whole number: 10 tenths. */
const STEPS_PER_UNIT = Math.round(1 / LIMITS.bracketStep);

/** A bracket as a whole number of tenths: 27 for 2.7. */
export function bracketTenths(value: number): number {
  return Math.round(value / LIMITS.bracketStep);
}

/** True for a number a game may store: 1.0 to 5.0, in steps of 0.1. */
export function isBracket(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (value < LIMITS.bracketMin || value > LIMITS.bracketMax) return false;
  // 2.7 divided by 0.1 comes out as 26.999…, so the step is checked with a tolerance.
  const steps = value / LIMITS.bracketStep;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

/** The same bracket without floating-point noise: 2.7000000000000006 becomes 2.7. */
export function cleanBracket(value: number): number {
  return bracketTenths(value) / STEPS_PER_UNIT;
}

/**
 * The named bracket a game's bracket sits nearest: 2.7 counts toward 3. A dead
 * heat, 2.5, counts toward the stronger of the two.
 */
export function nearestBracket(value: number): number {
  return Math.min(LIMITS.bracketMax, Math.max(LIMITS.bracketMin, Math.round(value)));
}

/** "3" for a whole bracket, "2.7" for one between. */
export function formatBracket(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** What the last bracket is read from: when a game was played and recorded, and the bracket it used. */
export type BracketSource = Pick<GameRecord, "id" | "playedOn" | "createdAt" | "bracket">;

/** True when `game` was played after `other`, or was recorded later on the same day. */
function playedAfter(game: BracketSource, other: BracketSource): boolean {
  return (
    game.playedOn > other.playedOn ||
    (game.playedOn === other.playedOn &&
      (game.createdAt > other.createdAt || (game.createdAt === other.createdAt && game.id > other.id)))
  );
}

/**
 * The bracket to offer the next game: the one on the newest game that has a
 * bracket, over every season. Newest is by day of play, then by when it was
 * recorded, the order the game history uses. A game saved without a bracket is
 * passed over. Null when no game has recorded one.
 */
export function lastBracket(games: readonly BracketSource[]): number | null {
  let newest: BracketSource | null = null;
  let bracket: number | null = null;
  for (const game of games) {
    const value = game.bracket;
    if (value === null) continue;
    if (!newest || playedAfter(game, newest)) {
      newest = game;
      bracket = value;
    }
  }
  return bracket === null ? null : cleanBracket(bracket);
}
