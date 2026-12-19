/**
 * The names of the Cabinet 64, the one palette every piece of the app's
 * pixel art is drawn with. The colors themselves are in
 * `src/lib/pixel/palette.ts`, which is tied to this list by its type, so a
 * name cannot be added to one and left out of the other.
 *
 * This list is here so the API can check an icon the administrator uploads:
 * a pixel icon is a grid of these names, one for each cell.
 */
export const PALETTE_NAMES = [
  // Row 1, the darks.
  "ink",
  "deep",
  "panel",
  "black",
  "cell",
  "navy",
  "midnight",
  "duskDeep",
  // Row 2, the arcane.
  "dusk",
  "violet",
  "plum",
  "magenta",
  "ether",
  "lavenderDark",
  "wisp",
  "lavender",
  // Row 3, water.
  "teal",
  "mist",
  "sea",
  "blueDark",
  "manaU",
  "skyBlue",
  "skyLight",
  "skyPale",
  // Row 4, fire.
  "goldDark",
  "amber",
  "gold",
  "ember",
  "redDark",
  "manaR",
  "flame",
  "sunset",
  // Row 5, the warm lights.
  "umber",
  "leather",
  "bronze",
  "sun",
  "glow",
  "ice",
  "white",
  "cream",
  // Row 6, paper and metal.
  "stone",
  "metalDark",
  "faint",
  "soft",
  "metal",
  "manaW",
  "blush",
  "lilac",
  // Row 7, the greens.
  "leafDeep",
  "leafDark",
  "greenDark",
  "moss",
  "manaG",
  "leaf",
  "mint",
  "leafLight",
  // Row 8, flesh and hair.
  "hair",
  "skinDark",
  "skin",
  "pale",
  "goblinDark",
  "goblin",
  "sageDark",
  "sage",
] as const;

export type PaletteName = (typeof PALETTE_NAMES)[number];

/** The names as a set, for checking a cell. */
export const PALETTE_NAME_SET: ReadonlySet<string> = new Set(PALETTE_NAMES);

/** An empty cell, in the grid of a pixel icon. */
export const EMPTY_CELL = ".";
