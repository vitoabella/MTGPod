/**
 * The pixel badges the award screen and the trophy lists draw.
 *
 * Each trophy has one 12 by 12 motif, drawn inside a 16 by 16 plate: a 1px
 * frame, a 1px dark inner rule and the motif. The frame is the step's accent,
 * so the steps of one trophy can be told apart by color and by the small marks
 * along the bottom edge. A locked trophy is a closed plate with no motif.
 *
 * Everything is data: `badgeFor` turns a trophy id and step into runs of
 * colored cells, which the component draws as plain SVG rectangles. The same
 * motifs serve as the app's glyphs (`motifCells`), drawn in whatever inks a
 * place asks for.
 */

import { PALETTE } from "@/lib/pixel/palette";

/** The palette's colors, under the names the motifs were drawn with. */
const CREAM = PALETTE.cream;
const SOFT = PALETTE.soft;
const FAINT = PALETTE.faint;
const GOLD = PALETTE.gold;
const AMBER = PALETTE.amber;
const RED = PALETTE.manaR;
const BLUE = PALETTE.manaU;
const GREEN = PALETTE.manaG;
const WHITE = PALETTE.manaW;
const BLACK = PALETTE.black;
const DEEP = PALETTE.deep;
const PLATE = PALETTE.panel;
const RULE = PALETTE.cell;

/** The letters a motif may use. `.` leaves the plate showing. */
export type BadgeLetter = "a" | "p" | "h" | "q" | "d" | "w" | "u" | "b" | "r" | "g" | ".";

/**
 * The ink each letter of a motif is drawn with. A letter left out, or mapped
 * to an empty color, leaves its cell open, so one motif can be drawn in a
 * full palette or as a one-color stamp.
 */
export type BadgeInks = Partial<Record<BadgeLetter, string>>;

export type BadgeSpec = {
  /** Twelve rows of twelve letters. `a` is the step's accent. */
  motif: readonly string[];
  /** One accent per step, lowest first. Extra steps reuse the last one. */
  accents: readonly string[];
  /** The motif's body color, usually a token or a mana color. */
  primary: string;
  /** The motif's lit edge. */
  highlight: string;
  /** The motif's second color. */
  secondary: string;
  /** The motif's shadowed body. */
  deep: string;
};

export type BadgePalette = {
  accent: string;
  primary: string;
  highlight: string;
  secondary: string;
  deep: string;
  /** The cabinet panel the plate is printed on. */
  plate: string;
};

export type BadgeCell = {
  x: number;
  y: number;
  /** Width in badge cells. */
  w: number;
  color: string;
};

export type BadgeDrawing = {
  cells: BadgeCell[];
  palette: BadgePalette;
  /** The step that was drawn, after clamping. */
  step: number;
  locked: boolean;
};

/** A plain star, for a trophy id the app does not know yet. */
const FALLBACK_MOTIF: readonly string[] = [
  "............",
  ".....aa.....",
  "....aaaa....",
  "aaaaaaaaaaaa",
  ".aaaaaaaaaa.",
  "..aaaaaaaa..",
  "...aaaaaa...",
  "..aaaaaaaa..",
  "..aa....aa..",
  ".a........a.",
  "............",
  "............",
];

const FALLBACK_SPEC: BadgeSpec = {
  motif: FALLBACK_MOTIF,
  accents: [GOLD, AMBER, CREAM, WHITE],
  primary: GOLD,
  highlight: CREAM,
  secondary: AMBER,
  deep: DEEP,
};

export const BADGE_SPECS: Record<string, BadgeSpec> = {
  // A coin: the pre-game talk that starts the pod's history.
  "rule-0": {
    motif: [
      "...pppppp...",
      "..phhhhhhp..",
      ".phhhhhhhhp.",
      ".phhaaaahhp.",
      "phhaaaaaahhp",
      "phhaaaaaahhp",
      "phhaaaaaahhp",
      "phhaaaaaahhp",
      ".phhaaaahhp.",
      ".phhhhhhhhp.",
      "..phhhhhhp..",
      "...pppppp...",
    ],
    accents: [AMBER],
    primary: GOLD,
    highlight: CREAM,
    secondary: AMBER,
    deep: DEEP,
  },
  // A fanned deck: the 99 cards beside the commander.
  "the-99": {
    motif: [
      "............",
      "......pppp..",
      "......phhp..",
      "....pppppp..",
      "....phhhhp..",
      "..pppppppp..",
      "..phhhhhhp..",
      "ppppppppppp.",
      "phhhhhhhhhhp",
      "ppppppppppp.",
      ".dddddddddd.",
      "............",
    ],
    accents: [SOFT, BLUE, GOLD, CREAM],
    primary: BLUE,
    highlight: WHITE,
    secondary: CREAM,
    deep: DEEP,
  },
  // A dragon's head: the format's elder dragon.
  "elder-dragon": {
    motif: [
      "............",
      ".pp.........",
      ".ppp........",
      "..pppppppp..",
      "..phhhhhhp..",
      "..phaahhhp..",
      "..phhhhhhp..",
      "..pppppppp..",
      "..ph.pp.ph..",
      "...pppppp...",
      "....p..p....",
      "............",
    ],
    accents: [RED, AMBER],
    primary: RED,
    highlight: AMBER,
    secondary: GOLD,
    deep: DEEP,
  },
  // A command tower with a lit gate: the command zone.
  "command-zone": {
    motif: [
      ".....pp.....",
      "....pppp....",
      "....phhp....",
      "....phhp....",
      "...pppppp...",
      "...phhhhp...",
      "...phaahp...",
      "...phaahp...",
      "..pppppppp..",
      "..phhhhhhp..",
      ".pppppppppp.",
      "............",
    ],
    accents: [BLUE, GREEN, GOLD, CREAM],
    primary: BLUE,
    highlight: WHITE,
    secondary: GREEN,
    deep: DEEP,
  },
  // Five mana bars: WUBRG, the five colors.
  wubrg: {
    motif: [
      "............",
      "..wwwwwwww..",
      "..wwwwwwww..",
      "..uuuuuuuu..",
      "..uuuuuuuu..",
      "..bbbbbbbb..",
      "..bbbbbbbb..",
      "..rrrrrrrr..",
      "..rrrrrrrr..",
      "..gggggggg..",
      "..gggggggg..",
      "............",
    ],
    accents: [GOLD],
    primary: GOLD,
    highlight: CREAM,
    secondary: AMBER,
    deep: DEEP,
  },
  // A checkered flag: a whole roster of winners.
  "anyone-can-win": {
    motif: [
      "..pppppppp..",
      "..phphphph..",
      "..pppppppp..",
      "..phphphph..",
      "..pppppppp..",
      "..phphphph..",
      "..p.........",
      "..p.........",
      "..p.........",
      "..p.........",
      ".ppp........",
      "............",
    ],
    accents: [GOLD],
    primary: GREEN,
    highlight: CREAM,
    secondary: GOLD,
    deep: DEEP,
  },
  // Crossed swords: two players who keep meeting.
  "arch-nemesis": {
    motif: [
      "pp........pp",
      ".pp......pp.",
      "..pp....pp..",
      "...pp..pp...",
      "....pppp....",
      ".....aa.....",
      "....aaaa....",
      "...pp..pp...",
      "..pp....pp..",
      ".pp......pp.",
      "pp........pp",
      "............",
    ],
    accents: [SOFT, RED, GOLD],
    primary: SOFT,
    highlight: CREAM,
    secondary: RED,
    deep: DEEP,
  },
  // Three stars: three different winners in one day.
  "hat-trick": {
    motif: [
      "............",
      "..a.........",
      ".aaa........",
      "..a.........",
      "............",
      ".....a......",
      "....aaa.....",
      ".....a......",
      "............",
      "........a...",
      ".......aaa..",
      "........a...",
    ],
    accents: [AMBER, GOLD],
    primary: AMBER,
    highlight: CREAM,
    secondary: RED,
    deep: DEEP,
  },
  // A ring with a gem: the famous turn 1 Sol Ring.
  "turn-1-sol-ring": {
    motif: [
      "...pppppp...",
      "..pp....pp..",
      ".pp......pp.",
      ".p..aaaa..p.",
      "pp..ahha..pp",
      "pp..ahha..pp",
      ".p..aaaa..p.",
      ".pp......pp.",
      "..pp....pp..",
      "...pppppp...",
      "............",
      "............",
    ],
    accents: [GOLD, AMBER, CREAM],
    primary: GOLD,
    highlight: CREAM,
    secondary: AMBER,
    deep: DEEP,
  },
  // A starburst: a one-sided win.
  blowout: {
    motif: [
      ".....aa.....",
      ".a...aa...a.",
      "..a.aaaa.a..",
      "...aaaaaa...",
      "aaaaaaaaaaaa",
      "aaaaaaaaaaaa",
      "...aaaaaa...",
      "..a.aaaa.a..",
      ".a...aa...a.",
      ".....aa.....",
      "............",
      "............",
    ],
    accents: [RED, AMBER],
    primary: RED,
    highlight: AMBER,
    secondary: GOLD,
    deep: DEEP,
  },
  // An hourglass nearly out of sand: the closest game.
  "down-to-the-wire": {
    motif: [
      ".pppppppppp.",
      "..phhhhhhp..",
      "...phhhhp...",
      "....pahap...",
      ".....aa.....",
      ".....pp.....",
      "....aaha....",
      "...phhhhp...",
      "..phhhhhhp..",
      ".pppppppppp.",
      "............",
      "............",
    ],
    accents: [SOFT, AMBER],
    primary: AMBER,
    highlight: CREAM,
    secondary: RED,
    deep: DEEP,
  },
  // An open book: how the game was won, written down.
  saga: {
    motif: [
      "............",
      ".pppp..pppp.",
      "phhhhaahhhhp",
      "phhhhpphhhhp",
      "phdddppdddhp",
      "phhhhpphhhhp",
      "phdddppdddhp",
      "phhhhpphhhhp",
      ".pppp..pppp.",
      "............",
      "............",
      "............",
    ],
    accents: [SOFT, CREAM, GOLD, AMBER],
    primary: CREAM,
    highlight: WHITE,
    secondary: SOFT,
    deep: DEEP,
  },
  // A lightning bolt: the game ended in a single abrupt turn.
  "combo-off": {
    motif: [
      ".....pppp...",
      "....pppp....",
      "...pppp.....",
      "..pppppp....",
      "..ppaaaap...",
      "......aaa...",
      ".....ppp....",
      "....ppp.....",
      "...pppp.....",
      "..pppp......",
      ".ppp........",
      "............",
    ],
    accents: [BLUE, GOLD],
    primary: BLUE,
    highlight: WHITE,
    secondary: GOLD,
    deep: DEEP,
  },
  // A broad hull with one turret: the slow, late-ending game.
  battlecruiser: {
    motif: [
      "............",
      "....p..p....",
      "....p..p....",
      "....pppp....",
      "....phhp....",
      "pppppppppppp",
      "phhhhhhhhhhp",
      "pppppppppppp",
      ".dddddddddd.",
      "..d......d..",
      "............",
      "............",
    ],
    accents: [GREEN, GOLD],
    primary: GREEN,
    highlight: SOFT,
    secondary: GOLD,
    deep: DEEP,
  },
  // A pennant: the player's first win.
  "first-win": {
    motif: [
      "..p.........",
      "..ppppppppp.",
      "..phaaaahhp.",
      "..phaaaahhp.",
      "..ppppppppp.",
      "..p.........",
      "..p.........",
      "..p.........",
      "..p.........",
      ".ppp........",
      "............",
      "............",
    ],
    accents: [GOLD],
    primary: GOLD,
    highlight: CREAM,
    secondary: GREEN,
    deep: DEEP,
  },
  // A cog: the player who keeps turning up.
  grinder: {
    motif: [
      "....pppp....",
      "..pppppppp..",
      ".ppphhhhppp.",
      ".pph....hpp.",
      "ppph....hppp",
      "ppph.aa.hppp",
      "ppph.aa.hppp",
      "ppph....hppp",
      ".pph....hpp.",
      ".ppphhhhppp.",
      "..pppppppp..",
      "....pppp....",
    ],
    accents: [SOFT, BLUE, GOLD, CREAM],
    primary: FAINT,
    highlight: SOFT,
    secondary: BLUE,
    deep: DEEP,
  },
  // A cup: the player who takes the games.
  winner: {
    motif: [
      "pppppppppppp",
      "phhhhhhhhhhp",
      "phhaaaaaahhp",
      "pphhhhhhhhpp",
      ".ppphhhhppp.",
      "..ppphhppp..",
      "...pppppp...",
      ".....pp.....",
      ".....pp.....",
      "....pppp....",
      "...pppppp...",
      "............",
    ],
    accents: [AMBER, GOLD, CREAM, WHITE],
    primary: GOLD,
    highlight: CREAM,
    secondary: AMBER,
    deep: DEEP,
  },
  // A die showing five: wins in a row.
  "on-a-roll": {
    motif: [
      ".pppppppppp.",
      ".phhhhhhhhp.",
      ".phahhhhahp.",
      ".phhhhhhhhp.",
      ".phhaahhhhp.",
      ".phhaahhhhp.",
      ".phhhhhhhhp.",
      ".phahhhhahp.",
      ".phhhhhhhhp.",
      ".pppppppppp.",
      "............",
      "............",
    ],
    accents: [RED, GOLD, CREAM],
    primary: RED,
    highlight: CREAM,
    secondary: GREEN,
    deep: DEEP,
  },
  // A hooded face with red eyes: the player the table fears.
  boogeyman: {
    motif: [
      "...pppppp...",
      "..pppppppp..",
      ".pppppppppp.",
      ".ppddddddpp.",
      "ppdaaddaadpp",
      "ppdaaddaadpp",
      "ppddddddddpp",
      "ppdd.dd.ddpp",
      ".ppddddddpp.",
      "..pppppppp..",
      "...pppppp...",
      "............",
    ],
    accents: [RED],
    primary: SOFT,
    highlight: CREAM,
    secondary: DEEP,
    deep: DEEP,
  },
  // A crown: one player against the whole table.
  archenemy: {
    motif: [
      "p..p..p..p..",
      "pp.pp.pp.pp.",
      "pppppppppppp",
      "phhhhhhhhhhp",
      "phaahhaahhhp",
      "phaahhaahhhp",
      "pppppppppppp",
      ".dddddddddd.",
      "............",
      "............",
      "............",
      "............",
    ],
    accents: [AMBER],
    primary: GOLD,
    highlight: CREAM,
    secondary: RED,
    deep: DEEP,
  },
  // A shield with a chevron: a commander mastered.
  "the-general": {
    motif: [
      "pppppppppppp",
      "phhhhhhhhhhp",
      "phhhhhhhhhhp",
      "phhaaaaaahhp",
      ".phhaaaahhp.",
      "..phhaahhp..",
      "...phhhhp...",
      "....phhp....",
      ".....pp.....",
      "............",
      "............",
      "............",
    ],
    accents: [BLUE, GOLD, CREAM],
    primary: BLUE,
    highlight: CREAM,
    secondary: GOLD,
    deep: DEEP,
  },
  // A flask: a new commander brewed.
  brewer: {
    motif: [
      "....pppp....",
      "....phhp....",
      "....phhp....",
      "...pppppp...",
      "..pppppppp..",
      ".phhhhhhhhp.",
      ".phaaaaaahp.",
      ".phhhhhhhhp.",
      "..pppppppp..",
      "...dddddd...",
      "............",
      "............",
    ],
    accents: [GREEN, GOLD],
    primary: GREEN,
    highlight: WHITE,
    secondary: AMBER,
    deep: DEEP,
  },
};

/** The art for a trophy, or the fallback star for an id the app does not know. */
export function badgeSpecFor(trophyId: string): BadgeSpec {
  return BADGE_SPECS[trophyId] ?? FALLBACK_SPEC;
}

export function clampTier(tier: number, stepCount: number): number {
  const count = Math.max(1, Math.floor(stepCount));
  if (!Number.isFinite(tier)) return 0;
  return Math.min(Math.max(0, Math.floor(tier)), count - 1);
}

/** The inks a motif's letters take when it is drawn as a badge at one step. */
export function badgeInks(spec: BadgeSpec, accent: string): BadgeInks {
  return {
    a: accent,
    p: spec.primary,
    h: spec.highlight,
    q: spec.secondary,
    d: spec.deep,
    w: WHITE,
    u: BLUE,
    b: BLACK,
    r: RED,
    g: GREEN,
  };
}

/**
 * A motif as runs of colored cells on its own 12 by 12 grid, top-left cell
 * first. A letter with no ink, or a ".", leaves its cell open.
 */
export function motifCells(spec: Pick<BadgeSpec, "motif">, inks: BadgeInks): BadgeCell[] {
  const cells: BadgeCell[] = [];
  spec.motif.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const letter = row[x];
      const color = letter && letter !== "." ? inks[letter as BadgeLetter] : undefined;
      if (!color) {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < row.length && inks[row[x + w] as BadgeLetter] === color && row[x + w] !== ".") w += 1;
      cells.push({ x, y, w, color });
      x += w;
    }
  });
  return cells;
}

/**
 * Turn a trophy and step into runs of colored cells on a 16 by 16 plate.
 * Runs keep the SVG small: one rectangle per stretch of one color.
 */
export function badgeFor(trophyId: string, tier = 0, locked = false): BadgeDrawing {
  const spec = badgeSpecFor(trophyId);
  const step = locked ? 0 : clampTier(tier, spec.accents.length);
  const accent = locked ? RULE : (spec.accents[step] ?? spec.accents[0] ?? GOLD);

  const palette: BadgePalette = {
    accent,
    primary: spec.primary,
    highlight: spec.highlight,
    secondary: spec.secondary,
    deep: spec.deep,
    plate: PLATE,
  };

  const grid: string[][] = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => PLATE));
  const set = (x: number, y: number, color: string) => {
    if (x >= 0 && x < 16 && y >= 0 && y < 16) grid[y]![x] = color;
  };

  if (locked) {
    // A closed plate: frame, inner rule, nothing drawn on it.
    for (let i = 0; i < 16; i += 1) {
      set(i, 0, RULE);
      set(i, 15, RULE);
      set(0, i, RULE);
      set(15, i, RULE);
    }
    for (let i = 2; i < 14; i += 1) {
      set(i, 2, BLACK);
      set(i, 13, BLACK);
      set(2, i, BLACK);
      set(13, i, BLACK);
    }
  } else {
    // The frame carries the step's accent.
    for (let i = 0; i < 16; i += 1) {
      set(i, 0, accent);
      set(i, 15, accent);
      set(0, i, accent);
      set(15, i, accent);
    }
    // A dark inner rule keeps the motif off the frame.
    for (let i = 1; i < 15; i += 1) {
      set(i, 1, DEEP);
      set(i, 14, DEEP);
      set(1, i, DEEP);
      set(14, i, DEEP);
    }

    for (const cell of motifCells(spec, badgeInks(spec, accent))) {
      for (let x = cell.x; x < cell.x + cell.w; x += 1) set(x + 2, cell.y + 2, cell.color);
    }

    // Small marks along the bottom frame: one more for every step reached.
    for (let mark = 0; mark <= step; mark += 1) {
      const x = 3 + mark * 3;
      set(x, 15, spec.highlight);
      set(x + 1, 15, spec.highlight);
    }
  }

  const cells: BadgeCell[] = [];
  for (let y = 0; y < 16; y += 1) {
    let x = 0;
    while (x < 16) {
      const color = grid[y]![x]!;
      let w = 1;
      while (x + w < 16 && grid[y]![x + w] === color) w += 1;
      cells.push({ x, y, w, color });
      x += w;
    }
  }

  return { cells, palette, step, locked };
}

/** The step count a trophy's badge offers, at least one. */
export function badgeStepCount(trophyId: string): number {
  return Math.max(1, badgeSpecFor(trophyId).accents.length);
}
