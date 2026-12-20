/**
 * The app's glyphs: 12 by 12 pixel motifs that stand for a thing the page
 * names, so a figure can be opened by a picture instead of a sentence.
 *
 * A trophy's own motif (from `src/lib/awards/badges.ts`) is reused wherever it
 * is the natural picture: the deck for games, the cup for trophies, the ring
 * for a turn 1 Sol Ring. The motifs here are the ones no trophy draws. Each is
 * drawn with the same letters as a badge, so one motif can be shown in full
 * color or stamped in a single ink, as a name bar's emblem is.
 */

import { badgeInks, badgeSpecFor, motifCells, type BadgeCell, type BadgeInks } from "@/lib/awards/badges";
import { PALETTE } from "@/lib/pixel/palette";

/** The letters a glyph may use, the badge's letters and the outline's. */
export type GlyphLetter = keyof BadgeInks;

/** One glyph: its twelve rows, and the inks it is drawn in when it is shown in color. */
export type GlyphSpec = {
  motif: readonly string[];
  inks: BadgeInks;
};

const GOLD_INKS: BadgeInks = {
  a: PALETTE.gold,
  p: PALETTE.cream,
  h: PALETTE.white,
  q: PALETTE.amber,
  d: PALETTE.goldDark,
};

const GLYPHS = {
  /** Five steps, each one lit: the brackets a table may play at. */
  bracket: {
    motif: [
      "..........aa",
      "..........pp",
      "........aapp",
      "........pppp",
      "......aapppp",
      "......pppppp",
      "....aapppppp",
      "....pppppppp",
      "..aapppppppp",
      "..pppppppppp",
      "............",
      "............",
    ],
    inks: GOLD_INKS,
  },
  /** A calendar page with four marks: the four-month seasons. */
  seasons: {
    motif: [
      "..a......a..",
      ".aaaaaaaaaa.",
      ".pppppppppp.",
      ".pppppppppp.",
      ".pp.aa.aa.p.",
      ".pp.aa.aa.p.",
      ".pppppppppp.",
      ".pp.aa.aa.p.",
      ".pp.aa.aa.p.",
      ".pppppppppp.",
      "............",
      "............",
    ],
    inks: GOLD_INKS,
  },
  /** A rostrum of three places, with a star over the first. */
  podium: {
    motif: [
      ".....hh.....",
      "....hhhh....",
      ".....aa.....",
      "....aaaa....",
      "....aaaa....",
      ".pp.aaaa.pp.",
      ".pp.aaaa.qq.",
      ".pp.aaaa.qq.",
      ".pp.aaaa.qq.",
      "pqqqqqqqqqqa",
      "dddddddddddd",
      "............",
    ],
    inks: { ...GOLD_INKS, q: PALETTE.soft },
  },
  /** Three rings and a bullseye: the best win rate. */
  target: {
    motif: [
      "pppppppppppp",
      "p..........p",
      "p.aaaaaaaa.p",
      "p.a......a.p",
      "p.a.pppp.a.p",
      "p.a.phhp.a.p",
      "p.a.phhp.a.p",
      "p.a.pppp.a.p",
      "p.a......a.p",
      "p.aaaaaaaa.p",
      "p..........p",
      "pppppppppppp",
    ],
    inks: GOLD_INKS,
  },
  /** Two rings that share a link: a pair. */
  links: {
    motif: [
      "..aaa..aaa..",
      ".ah..aa..ha.",
      "a....aa....a",
      "a...a..a...a",
      "a..a....a..a",
      "a..a....a..a",
      "a...a..a...a",
      "a....aa....a",
      ".ah..aa..ha.",
      "..aaa..aaa..",
      "............",
      "............",
    ],
    inks: GOLD_INKS,
  },
  /** The night a game was played: a crescent moon. */
  moon: {
    motif: [
      "....pppp....",
      "..pppppppp..",
      ".pppppppppp.",
      ".ppppp......",
      "ppppp.......",
      "pppp........",
      "pppp........",
      "pppp........",
      ".ppppp......",
      ".pppppppppp.",
      "..pppppppp..",
      "....pppp....",
    ],
    inks: GOLD_INKS,
  },
  /** Crossed swords: the games themselves. */
  swords: {
    motif: [
      "pp........pp",
      "hpp......pph",
      ".hpp....pph.",
      "..hpp..pph..",
      "...hpppph...",
      "....adad....",
      "...hpppph...",
      "..aa....aa..",
      ".hah....hah.",
      "..aa....aa..",
      ".haa....aah.",
      "............",
    ],
    inks: { ...GOLD_INKS, d: PALETTE.umber },
  },
  /** A star: the record. */
  star: {
    motif: [
      ".....aa.....",
      ".....aa.....",
      "....hhhh....",
      "aaaaaaaaaaaa",
      ".aaaaaaaaaa.",
      "..aaaaaaaa..",
      "...aaaaaa...",
      "...aaaaaa...",
      "..aaa..aaa..",
      "..aa....aa..",
      ".a........a.",
      "............",
    ],
    inks: GOLD_INKS,
  },
  /** A cup with two handles: the trophy room. */
  "cup": {
    motif: [
      ".aaaaaaaaaa.",
      "a.aaaaaaaa.a",
      "a.ahhhhhhha.",
      ".a.ahhhha.a.",
      "....aaaa....",
      ".....aa.....",
      ".....aa.....",
      "....aaaa....",
      "..aaaaaaaa..",
      "..dddddddd..",
      "............",
      "............",
    ],
    inks: GOLD_INKS,
  },
  /** A die showing five: the randomizer on the player card. */
  dice: {
    motif: [
      ".aaaaaaaaaa.",
      "aaaaaaaaaaaa",
      "aaahhaahhaaa",
      "aaahhaahhaaa",
      "aaaaaaaaaaaa",
      "aaaaahhaaaaa",
      "aaaaahhaaaaa",
      "aaaaaaaaaaaa",
      "aaahhaahhaaa",
      "aaahhaahhaaa",
      "aaaaaaaaaaaa",
      ".aaaaaaaaaa.",
    ],
    inks: { ...GOLD_INKS, a: PALETTE.cream, h: PALETTE.deep },
  },
  /** A pencil with its point to the lower left: changing the banner's scene. */
  pencil: {
    motif: [
      ".........qqq",
      "........qqq.",
      ".......aaa..",
      "......php...",
      ".....php....",
      "....php.....",
      "...php......",
      "..aaa.......",
      ".da.........",
      "d...........",
      "............",
      "............",
    ],
    inks: GOLD_INKS,
  },
} as const satisfies Record<string, GlyphSpec>;

export type DrawnGlyphName = keyof typeof GLYPHS;

/** Every glyph drawn here. */
export const GLYPH_NAMES = Object.keys(GLYPHS) as DrawnGlyphName[];

/** Anything a glyph can be drawn from: one of its own motifs, or a trophy's. */
export type GlyphName = DrawnGlyphName | (string & {});

/** True when the name is one of the glyphs drawn here. */
export function isDrawnGlyph(name: string): name is DrawnGlyphName {
  return Object.hasOwn(GLYPHS, name);
}

/** The motif a glyph is drawn from: its own, or a trophy's. */
function glyphMotif(name: GlyphName): { motif: readonly string[]; inks: BadgeInks } {
  if (isDrawnGlyph(name)) return GLYPHS[name];
  // A trophy's motif, in the colors of its lowest step.
  const spec = badgeSpecFor(name);
  return { motif: spec.motif, inks: badgeInks(spec, spec.accents[0] ?? PALETTE.gold) };
}

/**
 * A glyph's cells in the inks given. With no inks it takes the ones it was
 * drawn with; a stamp passes one ink for every letter.
 */
export function glyphCells(name: GlyphName, inks?: BadgeInks): BadgeCell[] {
  const spec = glyphMotif(name);
  return motifCells(spec, inks ?? spec.inks);
}

/** The same ink for every letter: a one-color stamp. */
export function stampInks(ink: string): BadgeInks {
  return { a: ink, p: ink, h: ink, q: ink, d: ink, w: ink, u: ink, b: ink, r: ink, g: ink };
}

/** Every color the glyphs draw with, for the palette test. */
export function glyphColors(): string[] {
  const colors = new Set<string>();
  for (const name of GLYPH_NAMES) {
    for (const cell of glyphCells(name)) colors.add(cell.color);
  }
  return [...colors];
}
