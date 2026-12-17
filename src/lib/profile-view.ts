/** The words My profile uses for a record, so the figures read the same way wherever they appear. */
import type { PlayerRecord } from "@shared/stats";

/** "3 games · 2 wins · 67%", or the same with the singular forms. */
export function recordLine(record: PlayerRecord): string {
  const games = `${record.games} ${record.games === 1 ? "game" : "games"}`;
  const wins = `${record.wins} ${record.wins === 1 ? "win" : "wins"}`;
  return `${games} · ${wins} · ${Math.round(record.rate * 100)}%`;
}

/** The anchor of the record section on My profile. `ProfilePage` puts it on that section. */
export const PROFILE_RECORD_ANCHOR = "record";

/** My profile, at its record section: where View stats leads when it is pressed. */
export const PROFILE_RECORD_PATH = `/me#${PROFILE_RECORD_ANCHOR}`;

/** "67%", the win rate rounded to a whole percent. */
export function rateLabel(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}
