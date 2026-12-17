/**
 * The expansion symbols a player card can carry, stamped in one ink at the
 * right of its type bar.
 *
 * They are drawn here by rule on a 12 by 12 grid, each one for a place a
 * card's art can be set in, plus a star for the ether between them. A card's
 * symbol is rolled from a hash of its owner, so it stays the same wherever
 * the card opens. A name that has not been claimed carries a core-set symbol
 * instead: an "M" and the season it first played in, drawn in a tiny pixel
 * alphabet.
 */

import { Pen, type PixelShapes } from "@/lib/banner/pen";
import { hashUnit, seedHash } from "@/lib/banner/random";

/** The placeholder ink a symbol's cells are drawn with; a stamp replaces it. */
export const SYMBOL_INK = "#000000";

export type ExpansionSymbol = {
  id: string;
  /** What the symbol is called, for anyone who hears the page. */
  label: string;
  /** The symbol's cells, one color, on a 12 by 12 grid. */
  shapes: PixelShapes;
};

function symbol(id: string, label: string, draw: (pen: Pen) => void): ExpansionSymbol {
  const pen = new Pen(12, 12);
  draw(pen);
  return { id, label, shapes: pen.shapes() };
}

/** A disc of whole cells, like the suns and moons of the scenes. */
function disc(pen: Pen, cx: number, cy: number, radius: number, color: string): void {
  for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
    for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= radius * radius + radius * 0.4) pen.set(x, y, color);
    }
  }
}

/** A triangle standing on `base`, its point at `apexX`, `apexY`. */
function triangle(pen: Pen, apexX: number, apexY: number, base: number, color: string): void {
  for (let y = apexY; y <= base; y += 1) {
    const half = y - apexY;
    pen.rect(apexX - half, y, half * 2 + 1, 1, color);
  }
}

export const EXPANSION_SYMBOLS: readonly ExpansionSymbol[] = [
  symbol("star", "the ether", (pen) => {
    // A four-pointed star: narrow at the tips, wide where they cross.
    const widths = [2, 2, 4, 6, 8, 12, 12, 8, 6, 4, 2, 2];
    widths.forEach((width, y) => pen.rect(6 - width / 2, y, width, 1, SYMBOL_INK));
  }),
  symbol("sun", "the plains", (pen) => {
    disc(pen, 6, 6, 3.2, SYMBOL_INK);
    for (const [x, y] of [
      [5, 0],
      [5, 11],
      [0, 5],
      [11, 5],
    ]) {
      pen.rect(x, y, 2, 1, SYMBOL_INK);
    }
    pen.set(2, 2, SYMBOL_INK);
    pen.set(9, 2, SYMBOL_INK);
    pen.set(2, 9, SYMBOL_INK);
    pen.set(9, 9, SYMBOL_INK);
  }),
  symbol("wave", "the island", (pen) => {
    pen.rect(5, 1, 6, 2, SYMBOL_INK);
    pen.rect(3, 3, 8, 2, SYMBOL_INK);
    pen.rect(2, 5, 7, 2, SYMBOL_INK);
    pen.rect(3, 7, 8, 1, SYMBOL_INK);
    pen.rect(0, 9, 12, 1, SYMBOL_INK);
    pen.rect(0, 11, 12, 1, SYMBOL_INK);
  }),
  symbol("moon", "the swamp", (pen) => {
    disc(pen, 6, 6, 5.2, SYMBOL_INK);
    disc(pen, 8.5, 5.5, 4.2, "");
  }),
  symbol("peak", "the mountain", (pen) => {
    triangle(pen, 5, 1, 10, SYMBOL_INK);
    triangle(pen, 10, 4, 10, SYMBOL_INK);
    pen.rect(0, 11, 12, 1, SYMBOL_INK);
  }),
  symbol("leaf", "the forest", (pen) => {
    for (let y = 0; y <= 9; y += 1) {
      for (let x = 1; x <= 10; x += 1) {
        const dx = (x + 0.5 - 6) / 5.2;
        const dy = (y + 0.5 - 5) / 5.4;
        if (dx * dx + dy * dy <= 1) pen.set(x, y, SYMBOL_INK);
      }
    }
    pen.rect(5, 10, 2, 2, SYMBOL_INK);
    // The vein down the leaf's middle.
    for (let y = 2; y <= 8; y += 1) pen.clear(6, y);
  }),
  symbol("tower", "the city", (pen) => {
    pen.rect(3, 1, 6, 11, SYMBOL_INK);
    pen.rect(2, 0, 2, 1, SYMBOL_INK);
    pen.rect(7, 0, 2, 1, SYMBOL_INK);
    pen.rect(5, 8, 2, 4, "");
  }),
  symbol("orbit", "the blind eternities", (pen) => {
    disc(pen, 6, 6.5, 5.2, SYMBOL_INK);
    disc(pen, 6, 6.5, 3, "");
    disc(pen, 10, 2, 1.6, SYMBOL_INK);
  }),
];

/** The star every symbol's set takes its place from, when a card names none. */
export const DEFAULT_EXPANSION_SYMBOL = EXPANSION_SYMBOLS[0]!;

/**
 * The symbol a card carries, rolled once for its owner and never changed
 * afterwards: the same account shows the same symbol in every pod.
 */
export function expansionSymbolFor(owner: string): ExpansionSymbol {
  if (EXPANSION_SYMBOLS.length === 1) return DEFAULT_EXPANSION_SYMBOL;
  const roll = hashUnit(seedHash(owner), 7);
  return EXPANSION_SYMBOLS[Math.floor(roll * EXPANSION_SYMBOLS.length)] ?? DEFAULT_EXPANSION_SYMBOL;
}

/** A tiny pixel alphabet for the season on a core-set symbol: five rows tall. */
const GLYPH_ROWS: Readonly<Record<string, readonly string[]>> = {
  M: ["a...a", "aa.aa", "a.a.a", "a...a", "a...a"],
  0: ["aaa", "a.a", "a.a", "a.a", "aaa"],
  1: [".a.", "aa.", ".a.", ".a.", "aaa"],
  2: ["aaa", "..a", "aaa", "a..", "aaa"],
  3: ["aaa", "..a", ".aa", "..a", "aaa"],
  4: ["a.a", "a.a", "aaa", "..a", "..a"],
  5: ["aaa", "a..", "aaa", "..a", "aaa"],
  6: ["aaa", "a..", "aaa", "a.a", "aaa"],
  7: ["aaa", "..a", "..a", "..a", "..a"],
  8: ["aaa", "a.a", "aaa", "a.a", "aaa"],
  9: ["aaa", "a.a", "aaa", "..a", "aaa"],
};

/** The width, in cells, of the core-set symbol for a season. */
export function coreSymbolWidth(season: number): number {
  return 2 + 5 + 1 + 3 * Math.max(1, String(season).length);
}

/**
 * The core-set symbol of a name still to be claimed: a plate holding an "M"
 * and the number of the season it first played in. Rows of marks on a grid
 * `coreSymbolWidth(season)` cells wide and nine tall.
 */
export function coreSymbolMarks(season: number): string[][] {
  const width = coreSymbolWidth(season);
  const grid: string[][] = Array.from({ length: 9 }, () => new Array<string>(width).fill("."));
  for (let x = 0; x < width; x += 1) {
    grid[0]![x] = "a";
    grid[8]![x] = "a";
  }
  const text = `M${season}`;
  let x = 1;
  for (const letter of text) {
    for (const [row, line] of (GLYPH_ROWS[letter] ?? []).entries()) {
      for (const [column, mark] of [...line].entries()) {
        if (mark === "a") grid[row + 2]![x + column] = "a";
      }
    }
    x += (GLYPH_ROWS[letter]?.[0]?.length ?? 0) + 1;
  }
  return grid;
}

/** The season on an unclaimed name's symbol. Seasons are not numbered yet, so every one of them is the first. */
export const FIRST_SEASON = 1;
