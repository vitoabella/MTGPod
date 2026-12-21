/**
 * What My profile and its statistics page say about an account's performance:
 * the words for a season, a turn or a one-sidedness score, and the shape the
 * seasons and the commanders take on screen.
 */
import type { AccountDeck } from "@shared/api";
import type { SeasonPerformance } from "@shared/stats";

import { seasonByIdOrNull, seasonLabel } from "@/lib/season-view";

/** The season's own name, such as "Sep–Dec 2026"; the id itself when the season is not on the calendar. */
export function seasonName(seasonId: string): string {
  return seasonLabel(seasonId);
}

/** True for the season that is running now. */
export function isCurrentSeason(seasonId: string, now: Date = new Date()): boolean {
  return seasonId === currentSeasonId(now);
}

/** The id of the season running now, or null when the date cannot be read. */
export function currentSeasonId(now: Date = new Date()): string | null {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const season = month < "05" ? `${year}-01` : month < "09" ? `${year}-05` : `${year}-09`;
  return seasonByIdOrNull(season) ? season : null;
}

/**
 * The season with the best win rate among those with at least `LIMITS.topWinRateGames`
 * games (ten), as the pod record's top win rate does; a tie goes to the season
 * with more games, then to the newer one. Null when no season qualifies.
 */
export function bestSeason(seasons: readonly SeasonPerformance[], fewestGames = 10): SeasonPerformance | null {
  let best: SeasonPerformance | null = null;
  for (const season of seasons) {
    if (season.games < fewestGames) continue;
    if (
      !best ||
      season.rate > best.rate ||
      (season.rate === best.rate && (season.games > best.games || (season.games === best.games && season.seasonId > best.seasonId)))
    ) {
      best = season;
    }
  }
  return best;
}

/** A turn with one decimal, such as "8.5", or a dash when no win carried a turn. */
export function turnsLabel(turn: number | null | undefined): string {
  return typeof turn === "number" ? turn.toFixed(1) : "—";
}

/** How many whole cells a season's wins fill on a row of ten, like a win rate. */
export function seasonCells(season: SeasonPerformance): number {
  return Math.min(10, Math.floor(season.rate * 10 + 1e-6));
}

/** The nickname of the account's deck built around this commander, when it keeps one. */
export function deckNicknameFor(decks: readonly AccountDeck[], commanderId: string): string | null {
  return decks.find((deck) => deck.commander.id === commanderId)?.nickname ?? null;
}

/** "5 of 12 games", for a season line. */
export function gamesLine(season: SeasonPerformance): string {
  return `${season.wins} of ${season.games} ${season.games === 1 ? "game" : "games"} won`;
}
