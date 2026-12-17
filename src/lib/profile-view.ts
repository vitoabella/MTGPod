/** The words My profile uses for a record, so the figures read the same way wherever they appear. */
import type { PlayerRecord } from "@shared/stats";

/** "3 games · 2 wins · 67%", or the same with the singular forms. */
export function recordLine(record: PlayerRecord): string {
  const games = `${record.games} ${record.games === 1 ? "game" : "games"}`;
  const wins = `${record.wins} ${record.wins === 1 ? "win" : "wins"}`;
  return `${games} · ${wins} · ${Math.round(record.rate * 100)}%`;
}

/** "67%", the win rate rounded to a whole percent. */
export function rateLabel(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}
