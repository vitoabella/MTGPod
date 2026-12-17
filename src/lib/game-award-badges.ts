/**
 * The badges a closed game-history row shows for the trophies the game earned.
 *
 * A row has room for four 32px badges. Four or fewer stand as they are; more
 * than four leaves three badges and one placeholder that counts the rest, so
 * the row never grows with a long game's trophies and every row keeps the same
 * columns. The placeholder's card lists the trophies it stands for.
 */
import type { GameAward } from "@shared/api";

/** The most badges a game's row shows: three trophies and a count, or four trophies. */
export const GAME_BADGE_LIMIT = 4;

export type GameAwardBadges = {
  /** The trophies drawn as their own badges, in the game's order. */
  shown: GameAward[];
  /** The trophies the placeholder stands for, in the game's order. */
  hidden: GameAward[];
};

/**
 * Splits a game's trophies into the badges a row shows and the ones its count
 * stands for. More than the limit keeps the first three and counts the rest;
 * the count joins them as the row's fourth badge.
 */
export function gameAwardBadges(
  awards: readonly GameAward[],
  limit: number = GAME_BADGE_LIMIT,
): GameAwardBadges {
  const shownCount = awards.length > limit ? Math.max(0, limit - 1) : awards.length;
  return {
    shown: awards.slice(0, shownCount),
    hidden: awards.slice(shownCount),
  };
}

/** The placeholder badge's accessible name: how many trophies it stands for and where. */
export function gameAwardsMoreLabel(count: number): string {
  return `${count} more ${count === 1 ? "trophy" : "trophies"} from this game`;
}
