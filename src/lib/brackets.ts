/**
 * The names of the Commander brackets. The app stores only the number, because
 * the names belong to Wizards of the Coast and can change.
 *
 * Verified on 16 December 2026 against the Commander Brackets Beta Update of
 * 14 December 2026 (magic.wizards.com): Bracket 1 Exhibition, 2 Battlecruiser,
 * 3 Clash, 4 High-Power, 5 Unlimited.
 */
import { LIMITS } from "@shared/api";

export const BRACKET_NAMES: Readonly<Record<number, string>> = {
  1: "Exhibition",
  2: "Battlecruiser",
  3: "Clash",
  4: "High-Power",
  5: "Unlimited",
};

/** The five brackets, lowest first. */
export const BRACKETS: readonly number[] = Array.from(
  { length: LIMITS.bracketMax - LIMITS.bracketMin + 1 },
  (_, index) => LIMITS.bracketMin + index,
);

/** The current name of a bracket, or null for a number outside 1 to 5. */
export function bracketName(bracket: number | null | undefined): string | null {
  if (typeof bracket !== "number" || !Number.isInteger(bracket)) return null;
  return BRACKET_NAMES[bracket] ?? null;
}

/** "Bracket 3 · Clash", or "Bracket 3" if the name is unknown, or "No bracket recorded". */
export function bracketLabel(bracket: number | null | undefined): string {
  if (typeof bracket !== "number" || !Number.isInteger(bracket)) return "No bracket recorded";
  const name = bracketName(bracket);
  return name ? `Bracket ${bracket} · ${name}` : `Bracket ${bracket}`;
}

/** A short bracket for a tight cell: "3 · Clash". */
export function bracketShortLabel(bracket: number | null | undefined): string {
  if (typeof bracket !== "number" || !Number.isInteger(bracket)) return "Not recorded";
  const name = bracketName(bracket);
  return name ? `${bracket} · ${name}` : String(bracket);
}
