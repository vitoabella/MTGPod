/**
 * The names of the Commander brackets. The app stores only the number, because
 * the names belong to Wizards of the Coast and can change.
 *
 * Verified on 16 December 2026 against the Commander Brackets Beta Update of
 * 14 December 2026 (magic.wizards.com): Bracket 1 Exhibition, 2 Battlecruiser,
 * 3 Clash, 4 High-Power, 5 Unlimited. The five whole numbers are those brackets;
 * the tenths between them say where a table sits, in the words players already
 * use for them: a low 3, a high 2, or 3.5.
 */
import { LIMITS } from "@shared/api";
import { formatBracket } from "@shared/bracket";

export const BRACKET_NAMES: Readonly<Record<number, string>> = {
  1: "Exhibition",
  2: "Battlecruiser",
  3: "Clash",
  4: "High-Power",
  5: "Unlimited",
};

/** What each bracket expects of a table, in one line. */
export const BRACKET_DESCRIPTIONS: Readonly<Record<number, string>> = {
  1: "Theme over power: the rule of cool, and about nine turns to set up.",
  2: "Slow, incremental games. Wins build over several turns; no Game Changers.",
  3: "More disruption and consistency. Up to three Game Changers, none of them fast mana.",
  4: "Explosive, well-tuned decks. Combos and extra turns are allowed, with some fast mana.",
  5: "The strongest decks there are, built to win. Only the banned list applies.",
};

/** The tenths between two whole brackets, named for the lower one: 2.5 is "between 2". */
const BETWEEN_DESCRIPTIONS: Readonly<Record<number, string>> = {
  1: "Halfway: theme still comes first, but the deck has a focused plan.",
  2: "Halfway: a few Game Changers short of Clash, and stronger than most Battlecruiser tables.",
  3: "Halfway: above a Clash table, not yet running fast mana.",
  4: "Halfway: tuned to win, with a limit or two still in place.",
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

/**
 * Where a bracket sits against the five named ones: exactly on one, in its
 * lower or upper tenths, or halfway between two.
 */
export type BracketPosition =
  | { kind: "exact"; bracket: number }
  | { kind: "low"; bracket: number }
  | { kind: "high"; bracket: number }
  | { kind: "between"; lower: number; upper: number };

export function bracketPosition(value: number): BracketPosition {
  const lower = Math.floor(value);
  const tenths = Math.round((value - lower) * 10);
  if (tenths === 0) return { kind: "exact", bracket: lower };
  if (tenths === 5) return { kind: "between", lower, upper: lower + 1 };
  return tenths < 5 ? { kind: "low", bracket: lower } : { kind: "high", bracket: lower };
}

/** "Clash", "Low Clash", "High Battlecruiser" or "Between Battlecruiser and Clash". */
export function bracketPositionName(value: number): string {
  const position = bracketPosition(value);
  const nameOf = (bracket: number) => BRACKET_NAMES[bracket] ?? String(bracket);
  switch (position.kind) {
    case "exact":
      return nameOf(position.bracket);
    case "low":
      return `Low ${nameOf(position.bracket)}`;
    case "high": {
      const name = nameOf(position.bracket);
      // "High High-Power" would say the same word twice.
      return name.startsWith("High") ? `Upper ${name}` : `High ${name}`;
    }
    case "between":
      return `Between ${nameOf(position.lower)} and ${nameOf(position.upper)}`;
  }
}

/** The line under the slider: what the bracket at this position expects of a table. */
export function bracketDescription(value: number): string {
  const position = bracketPosition(value);
  if (position.kind === "between") {
    return BETWEEN_DESCRIPTIONS[position.lower] ?? BRACKET_DESCRIPTIONS[position.upper] ?? "";
  }
  return BRACKET_DESCRIPTIONS[position.bracket] ?? "";
}

/** "Bracket 3 · Clash", or "Bracket 3" if the name is unknown, or "No bracket recorded". */
export function bracketLabel(bracket: number | null | undefined): string {
  if (typeof bracket !== "number" || !Number.isFinite(bracket)) return "No bracket recorded";
  if (bracket < LIMITS.bracketMin || bracket > LIMITS.bracketMax) return `Bracket ${formatBracket(bracket)}`;
  return `Bracket ${formatBracket(bracket)} · ${bracketPositionName(bracket)}`;
}

/** A short bracket for a tight cell: "3 · Clash". */
export function bracketShortLabel(bracket: number | null | undefined): string {
  if (typeof bracket !== "number" || !Number.isFinite(bracket)) return "Not recorded";
  const text = formatBracket(bracket);
  if (bracket < LIMITS.bracketMin || bracket > LIMITS.bracketMax) return text;
  return `${text} · ${bracketPositionName(bracket)}`;
}
