import type { ManaColor } from "@shared/api";

/** A mana symbol: one of the five colors, or colorless. */
export type ManaIconColor = ManaColor | "C";

/**
 * The character each mana symbol lives at in the Mana font (mana-font 1.18.0).
 * The package's own stylesheet declares them as `.ms-w`, `.ms-u`, `.ms-b`,
 * `.ms-r`, `.ms-g` and `.ms-c`; we read the characters straight into the DOM so
 * the stylesheet and its rounded `.ms-cost` plates stay out of the cabinet.
 */
export const MANA_GLYPHS: Readonly<Record<ManaIconColor, string>> = {
  W: "\uE600",
  U: "\uE601",
  B: "\uE602",
  R: "\uE603",
  G: "\uE604",
  /** The colorless symbol from the Mana font's `.ms-c`. */
  C: "\uE904",
};

/**
 * The ink of each symbol on the cabinet ground: its own mana color, lifted only
 * where the printed value would disappear. Black mana keeps its true #1d1b22 as
 * the shade of a sprite but cannot be read as a 16px symbol on #0a0a0f, so the
 * symbol itself is drawn a step lighter, and colorless stays a quiet faint ink.
 */
export const MANA_INKS: Readonly<Record<ManaIconColor, string>> = {
  W: "#f1ead0",
  U: "#3b9ae1",
  B: "#a9a2b6",
  R: "#ef4b3a",
  G: "#3fa65b",
  C: "#a6a08a",
};

/** How each symbol is read out. */
export const MANA_LABELS: Readonly<Record<ManaIconColor, string>> = {
  W: "White mana",
  U: "Blue mana",
  B: "Black mana",
  R: "Red mana",
  G: "Green mana",
  C: "Colorless mana",
};

/** Every symbol the font can draw, in the order the design lists the colors. */
export const MANA_ICON_COLORS: readonly ManaIconColor[] = ["W", "U", "B", "R", "G", "C"];

/**
 * The Mana font draws each symbol inside a padded em box, so the glyph is set a
 * step larger than the square it sits in; the drawn symbol then fills the box
 * the way a pip should. 1.25 puts the ink at about nine tenths of the square.
 */
export const MANA_GLYPH_SCALE = 1.25;

/** The mana color names, used for the pips' spoken line. */
export const MANA_COLOR_NAMES: Readonly<Record<ManaColor, string>> = {
  W: "white",
  U: "blue",
  B: "black",
  R: "red",
  G: "green",
};

export function isManaIconColor(value: string): value is ManaIconColor {
  return Object.prototype.hasOwnProperty.call(MANA_GLYPHS, value);
}

/** The character for a mana symbol, or null for anything that is not one. */
export function manaGlyph(color: string): string | null {
  const key = color.toUpperCase();
  return isManaIconColor(key) ? MANA_GLYPHS[key] : null;
}
