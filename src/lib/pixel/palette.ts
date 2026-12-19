/**
 * The Cabinet 64: every color the app's pixel art is drawn with.
 *
 * The owner asked for pixel art that stays consistent: one fixed palette, the
 * way a game console has. Characters, portraits, trophies, glyphs, frames and
 * the banner scenes all take their colors from this one list and from nowhere
 * else. A test fails if a sprite draws a color that is not in it.
 *
 * The list holds the design tokens first (the cabinet's blacks and creams,
 * the arcade gold, the action red), the five mana colors, the six pod accents
 * with a light and a dark step for each, and the inks the characters and the
 * scenes need. It is laid out as eight rows of eight, so it can be printed as
 * one swatch sheet.
 */

// The shared list of names, which this object must cover exactly: no color missing, and none added here alone.
import type { PaletteName as SharedPaletteName } from "@shared/palette";

export const PALETTE = {
  /* Row 1, the darks: the outline, the cabinet, the night. */
  ink: "#0b0a10",
  deep: "#0a0a0f",
  panel: "#12121a",
  /** Mana black, and the darkest step of a night sky. */
  black: "#1d1b22",
  cell: "#262631",
  navy: "#12163f",
  midnight: "#1a1f55",
  duskDeep: "#251f3e",

  /* Row 2, the arcane: the ether, the dusk and a lavender lifted so it reads on black. */
  dusk: "#312a52",
  violet: "#241640",
  plum: "#4a2260",
  magenta: "#8a3363",
  ether: "#6a618e",
  lavenderDark: "#8574b5",
  wisp: "#948ab8",
  /** The black accent: black lifted to a lavender, so it stays readable on Cabinet Black. */
  lavender: "#c2b2ea",

  /* Row 3, water: still pools, the sea and the day's sky. */
  teal: "#2f5a58",
  mist: "#3d5c5b",
  sea: "#2f8fcb",
  /** The blue accent's dark step. */
  blueDark: "#2f6fb0",
  /** Mana blue. */
  manaU: "#3b9ae1",
  /** The blue accent. */
  skyBlue: "#6ab7ff",
  skyLight: "#a3daf2",
  skyPale: "#d2ecf6",

  /* Row 4, fire: gold, amber, the sunset and mana red. */
  goldDark: "#b8862a",
  amber: "#f2a93b",
  gold: "#f2c14e",
  ember: "#f08a4b",
  redDark: "#c2402f",
  /** Mana red, the same value as Action Red. */
  manaR: "#ef4b3a",
  /** The red accent. */
  flame: "#ff7566",
  sunset: "#c9504e",

  /* Row 5, the warm lights: leather, bronze, the sun and cream. */
  umber: "#4d3221",
  leather: "#7b5437",
  bronze: "#8a6a44",
  sun: "#ffd98a",
  glow: "#fff3b0",
  ice: "#bfe9ff",
  white: "#fffdf0",
  /** Cream ink, and the white accent. */
  cream: "#f4efdc",

  /* Row 6, paper and metal: the warm grays, and the light steps of two accents. */
  stone: "#6f6a5e",
  metalDark: "#918c7a",
  faint: "#a6a08a",
  soft: "#cfc8ad",
  metal: "#d8d3c1",
  /** Mana white. */
  manaW: "#f1ead0",
  blush: "#ffa89f",
  lilac: "#e4dcfa",

  /* Row 7, the greens: from the deepest shade to the youngest leaf. */
  leafDeep: "#1f3824",
  leafDark: "#3b7a38",
  /** The green accent's dark step. */
  greenDark: "#2f9455",
  moss: "#5c7f45",
  /** Mana green. */
  manaG: "#3fa65b",
  leaf: "#6db45a",
  /** The green accent. */
  mint: "#72d18e",
  leafLight: "#bde5a6",

  /* Row 8, flesh and hair: the inks that do not follow an accent. */
  hair: "#6b4a2e",
  skinDark: "#c9936b",
  skin: "#eab98f",
  /** A vampire's pale skin. */
  pale: "#efe0d6",
  goblinDark: "#559a3f",
  goblin: "#7cc25a",
  sageDark: "#789c74",
  /** A zombie's sage skin. */
  sage: "#9fbf8f",
} as const satisfies Record<SharedPaletteName, string>;

export type PaletteName = keyof typeof PALETTE;

/** Every color of the palette, in lower case, for checking a sprite's inks. */
export const PALETTE_COLORS: ReadonlySet<string> = new Set(
  Object.values(PALETTE).map((color) => color.toLowerCase()),
);

/** True when `color` is one of the palette's colors. */
export function isPaletteColor(color: string): boolean {
  return PALETTE_COLORS.has(color.toLowerCase());
}

/**
 * The colors a drawing uses that the palette does not hold. Empty for a
 * drawing that keeps to the palette.
 */
export function offPaletteColors(colors: Iterable<string>): string[] {
  const outside = new Set<string>();
  for (const color of colors) {
    if (color && !isPaletteColor(color)) outside.add(color);
  }
  return [...outside];
}

/** The rows of the swatch sheet, eight colors each, in the palette's order. */
export function paletteSheet(): PaletteName[][] {
  const names = Object.keys(PALETTE) as PaletteName[];
  const rows: PaletteName[][] = [];
  for (let index = 0; index < names.length; index += 8) rows.push(names.slice(index, index + 8));
  return rows;
}
