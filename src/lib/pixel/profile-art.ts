/**
 * The pixel art My profile draws that no trophy or glyph already draws: a tall
 * cup for the account's trophies, a medal for a season, and the back of a card
 * for a deck slot still to fill.
 *
 * Each piece is drawn with the letters a badge uses, so the same code turns
 * the rows into runs of cells, and every ink comes from the Cabinet 64. Light
 * falls from the top left: the lit step is on the top and the left, the shaded
 * step on the bottom and the right.
 */

import { motifCells, type BadgeCell, type BadgeInks } from "@/lib/awards/badges";
import { PALETTE } from "@/lib/pixel/palette";

export type ProfileArtSpec = {
  /** Rows of letters, top row first, every row as wide as the first. `.` leaves the cell open. */
  motif: readonly string[];
  /** The ink each letter is drawn with. */
  inks: BadgeInks;
};

/** The inks of gold: a cup, a first place, a chosen thing. */
export const GOLD_INKS: BadgeInks = {
  p: PALETTE.gold,
  h: PALETTE.glow,
  a: PALETTE.amber,
  q: PALETTE.cream,
  d: PALETTE.goldDark,
};

/** The same object in the palette's metals: a medal that is not a first place. */
export const METAL_INKS: BadgeInks = {
  p: PALETTE.metal,
  h: PALETTE.white,
  a: PALETTE.faint,
  q: PALETTE.sea,
  d: PALETTE.stone,
};

/** A tall cup with two handles and a star on its face: the trophies an account has earned. Twenty cells by sixteen. */
export const CUP: ProfileArtSpec = {
  motif: [
    "....pppppppppppp....",
    "....hhhhhhhhhhhh....",
    "....hppppppppppd....",
    "....hppppddppppd....",
    "pppphppppddppppdpppp",
    "h..phpddddddddpdp..d",
    "h..phppddddddppdp..d",
    "h..phppppddppppdp..d",
    "h..phppppddppppdp..d",
    "ddddh" + "pppppppppp" + "ddddd",
    "....h" + "pppppppppp" + "d....",
    "........ppdd........",
    "........ppdd........",
    "......ppppdddd......",
    "....phhhhhhhhhhdd...",
    "....pddddddddddp....",
  ],
  inks: GOLD_INKS,
};

/** A medal on a ribbon: one season of the account's record. Twelve cells by twelve. */
export const MEDAL: ProfileArtSpec = {
  motif: [
    "..qq..qq....",
    "..qq..qq....",
    "...qq..qq...",
    "....qqqq....",
    "..pppppppp..",
    "..phhhhhhp..",
    "..phaaaahp..",
    "..paaaaaap..",
    "..paaaaadp..",
    "..pddddddp..",
    "..pppppppp..",
    "............",
  ],
  inks: GOLD_INKS,
};

/** The back of a deck slot still to fill: a card back with a gold cross, sixteen cells by twenty. */
export const EMPTY_SLOT: ProfileArtSpec = {
  motif: [
    "qqqqqqqqqqqqqqqq",
    "qbbbbbbbbbbbbbbq",
    "qbqqqqqqqqqqqqbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbq....pp....qbq",
    "qbq....pp....qbq",
    "qbq.pppppppp.qbq",
    "qbq.pppppppp.qbq",
    "qbq....pp....qbq",
    "qbq....pp....qbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbq..........qbq",
    "qbqqqqqqqqqqqqbq",
    "qbbbbbbbbbbbbbbq",
    "qqqqqqqqqqqqqqqq",
  ],
  inks: { q: PALETTE.soft, b: PALETTE.cell, p: PALETTE.gold },
};

/** A spec's cells as runs, ready to draw. */
export function profileArtCells(spec: ProfileArtSpec, inks: BadgeInks = spec.inks): BadgeCell[] {
  return motifCells(spec, inks);
}

/** Every ink a set of specs draws, for the palette test. */
export function profileArtColors(specs: readonly ProfileArtSpec[]): string[] {
  return specs.flatMap((spec) => profileArtCells(spec).map((cell) => cell.color));
}
