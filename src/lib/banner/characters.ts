/**
 * The figures that stand in a banner.
 *
 * A character belongs to an account and is assembled from parts in
 * `src/lib/pixel/avatar.ts`: a head, a body and a hair style on a 16 by 24
 * grid, one mark per cell. Its cloth takes the accent of the name it stands
 * for, in a main and a darker step, which is the table kept here.
 *
 * The blank slate is not a character. It is the shadow with a question mark
 * floating above it, drawn for a name that nobody has claimed yet.
 */

import type { PodAccent } from "@shared/api";

import { PALETTE } from "@/lib/pixel/palette";

/** The grid every figure is drawn on. */
export const CHARACTER_WIDTH = 16;
export const CHARACTER_HEIGHT = 24;

/** One drawn figure: rows of marks, top row first. */
export type CharacterGrid = readonly (readonly string[])[];

/** The cloth of each accent: a main step and a darker one for folds and rims. */
const CLOTH: Record<PodAccent, { cloth: string; dark: string }> = {
  gold: { cloth: PALETTE.gold, dark: PALETTE.goldDark },
  white: { cloth: PALETTE.cream, dark: PALETTE.soft },
  blue: { cloth: PALETTE.skyBlue, dark: PALETTE.blueDark },
  black: { cloth: PALETTE.lavender, dark: PALETTE.lavenderDark },
  red: { cloth: PALETTE.flame, dark: PALETTE.redDark },
  green: { cloth: PALETTE.mint, dark: PALETTE.greenDark },
};

function rows(...lines: string[]): CharacterGrid {
  return lines.map((line) => [...line]);
}

/**
 * The blank slate: a still figure with no face. `b` is the body and `r` the
 * rim that lets it read on a dark scene; the scene supplies both inks.
 */
export const SHADOW_GRID: CharacterGrid = rows(
  "....oooooooo....",
  "...obbbbbbbbo...",
  "..obbbbbbbbbbo..",
  "..obbbbbbbbbbo..",
  "..obbbbbbbbbbo..",
  "..obbbbbbbbbbo..",
  "..obbbbbbbbbbo..",
  "...obbbbbbbbo...",
  "....obbbbbbo....",
  "..obbbbbbbbbbo..",
  ".obborbbbbrobbbo",
  ".obborbbbbrobbbo",
  ".obborbbbbrobbbo",
  ".obborbbbbrobbbo",
  ".obborbbbbrobbbo",
  ".oooorbbbbbbroo.",
  "..orbbbbbbbbro..",
  "...obbbrrobbbo..",
  "...obbbrrobbbo..",
  "...obbbrrobbbo..",
  "...obbbrrobbbo..",
  "...obbbrrobbbo..",
  "...obbbrrobbbo..",
  "..obbbr..rbbbo..",
);

/** The question mark above the shadow, before its outline is added. */
export const QUESTION_MARK: readonly (readonly string[])[] = rows(
  ".qqq.",
  "q...q",
  "....q",
  "...q.",
  "..q..",
  "..q..",
  ".....",
  "..q..",
);

/** The colors the cloth of an accent is painted with. */
export function clothFor(accent: PodAccent): { cloth: string; dark: string } {
  return CLOTH[accent];
}

/** The blank slate's rows as colors for one scene: its body, and the rim that outlines it. */
export function shadowColors(body: string, rim: string): string[][] {
  const inks: Record<string, string> = { b: body, r: rim, o: rim };
  return SHADOW_GRID.map((row) => row.map((mark) => inks[mark] ?? ""));
}

/**
 * The question mark as colored rows, with a one-cell outline drawn around it
 * so it reads on a pale sky as well as a dark one.
 */
export function questionMarkColors(ink: string, outline: string): string[][] {
  const width = QUESTION_MARK[0].length + 2;
  const height = QUESTION_MARK.length + 2;
  const cells: string[][] = Array.from({ length: height }, () => new Array<string>(width).fill(""));
  QUESTION_MARK.forEach((row, y) => {
    row.forEach((mark, x) => {
      if (mark === "q") cells[y + 1][x + 1] = ink;
    });
  });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (cells[y][x]) continue;
      const besideInk =
        cells[y - 1]?.[x] === ink || cells[y + 1]?.[x] === ink || cells[y][x - 1] === ink || cells[y][x + 1] === ink;
      if (besideInk) cells[y][x] = outline;
    }
  }
  return cells;
}

/** How many cells a set of colored rows paints. */
export function paintedCells(colors: readonly (readonly string[])[]): number {
  return colors.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
}
