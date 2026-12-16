/**
 * The characters a player may stand in their banner as.
 *
 * Each character is drawn by hand on a 16 by 24 grid, one mark per cell. A
 * mark names a role rather than a color: `c` and `d` are the cloth, which take
 * the player's accent, while skin, metal and leather keep their own colors. A
 * character may recolor a role, as the goblin does with its skin.
 *
 * The blank slate is not on the roster. It is a shadow with a question mark
 * floating above it, drawn for any player who has not chosen a character yet.
 */

import type { BannerCharacter, PodAccent } from "@shared/api";

/** The grid every character is drawn on. */
export const CHARACTER_WIDTH = 16;
export const CHARACTER_HEIGHT = 24;

/** One drawn character: rows of marks, top row first. */
export type CharacterGrid = readonly (readonly string[])[];

export const CHARACTER_ROLES = ["o", "c", "d", "s", "t", "h", "e", "m", "n", "w", "l", "k", "g"] as const;
export type CharacterRole = (typeof CHARACTER_ROLES)[number];

/** The fixed inks of the roles that do not follow the accent. */
const ROLE_INKS: Record<Exclude<CharacterRole, "c" | "d">, string> = {
  /** The outline that holds a figure together. */
  o: "#0b0a10",
  s: "#eab98f",
  t: "#c9936b",
  h: "#6b4a2e",
  e: "#1b1620",
  m: "#d8d3c1",
  n: "#918c7a",
  w: "#f7f2e2",
  l: "#7b5437",
  k: "#4d3221",
  g: "#fff3b0",
};

/** The cloth of each accent: a main step and a darker one for folds and rims. */
const CLOTH: Record<PodAccent, { cloth: string; dark: string }> = {
  gold: { cloth: "#f2c14e", dark: "#b8862a" },
  white: { cloth: "#f4efdc", dark: "#cfc8ad" },
  blue: { cloth: "#6ab7ff", dark: "#2f6fb0" },
  black: { cloth: "#c2b2ea", dark: "#8574b5" },
  red: { cloth: "#ff7566", dark: "#c2402f" },
  green: { cloth: "#72d18e", dark: "#2f9455" },
};

export type CharacterDefinition = {
  id: BannerCharacter;
  label: string;
  grid: CharacterGrid;
  /** Roles this character paints in its own ink, such as a goblin's skin. */
  inks?: Partial<Record<CharacterRole, string>>;
};

function rows(...lines: string[]): CharacterGrid {
  return lines.map((line) => [...line]);
}

/** A hooded wanderer with a lit staff. */
const PLANESWALKER: CharacterDefinition = {
  id: "planeswalker",
  label: "Planeswalker",
  grid: rows(
    ".....oooo.......",
    "....occcco......",
    "...occcccco.....",
    "..occcccccco..gg",
    ".occcccccccco.gg",
    ".ocddddddddco.nn",
    ".odssssssssdo.l.",
    ".odssessessdo.l.",
    ".odssssssssdo.l.",
    ".odssssssssdo.l.",
    ".oddddddddddo.l.",
    "..occcccccco..l.",
    ".occcccccccco.l.",
    ".occccccccccosl.",
    ".occccddcccco.l.",
    ".occcdccccdco.l.",
    ".occccddcccco.l.",
    ".occcccccccco.l.",
    ".occcdccccdco.l.",
    ".occcccccccco.l.",
    ".occccddcccco.l.",
    ".occcccccccco.l.",
    ".ocdddddddddo.l.",
    "..okk....kko..l.",
  ),
};

/** A pointed hat, a long beard and an orb in one hand. */
const WIZARD: CharacterDefinition = {
  id: "wizard",
  label: "Wizard",
  inks: { g: "#bfe9ff" },
  grid: rows(
    "......oo........",
    ".....occo.......",
    "....occcco......",
    "...occcccco.....",
    "..occcccccco....",
    ".oooooooooooooo.",
    ".occcccccccccco.",
    ".oooooooooooooo.",
    "..osssssssssso..",
    "..osssessessso..",
    "..osssssssssso..",
    "..otssssssssto..",
    "..owwwwwwwwwwo..",
    "...owwwwwwwwo...",
    "....owwwwwwo....",
    ".....owwwwo.....",
    "......owwo......",
    "...occcccccco...",
    "ggocccccccccco..",
    "ggocccccccccco..",
    "nnocccdccccdco..",
    "..occcccccccco..",
    "..occcccccccco..",
    "...okk....kko...",
  ),
};

/** A visored helmet with a plume, a breastplate and a sword at rest. */
const KNIGHT: CharacterDefinition = {
  id: "knight",
  label: "Knight",
  grid: rows(
    ".......cc.......",
    "......cccc......",
    "...oooccccooo...",
    "..ommmmmmmmmmo..",
    "..ommmmmmmmmmo..",
    "..omkkkkkkkkmo..",
    "..omkkkkkkkkmo..",
    "..ommmmmmmmmmo..",
    "..onmmmmmmmmno..",
    "...oooooooooo...",
    "...occcccccco.m.",
    "..occcmmmmccco.m",
    "..occcmmmmccco.m",
    "..occcmmmmccco.m",
    "..occcnnnnccco.m",
    "..occcccccccco.m",
    "..occcccccccco.m",
    "...occcccccco.m.",
    "...onn....nnonnn",
    "...onn....nno.k.",
    "...onn....nno.k.",
    "...onn....nno.k.",
    "...onn....nno.k.",
    "..okk......kko.m",
  ),
};

/** A small grinning goblin with long ears. */
const GOBLIN: CharacterDefinition = {
  id: "goblin",
  label: "Goblin",
  inks: { s: "#7cc25a", t: "#559a3f", e: "#f7f2e2" },
  grid: rows(
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "..o..........o..",
    ".oso........oso.",
    ".ossoooooooosso.",
    "..osssssssssso..",
    "..ossessssesso..",
    "..osssssssssso..",
    "..ossssttsssso..",
    "..osssskkkksso..",
    "...osssssssso...",
    "...occcccccco...",
    "..occcccccccco..",
    "..occdccccdcco..",
    "..occcccccccco..",
    "...olll..lllo...",
    "...olll..lllo...",
    "..okkk....kkko..",
  ),
};

/** The elf's cloak, with a strap running diagonally across it. */
function elfClothRow(strapAt: number): string {
  const interior = new Array<string>(10).fill("c");
  if (strapAt >= 0 && strapAt < interior.length) interior[strapAt] = "l";
  return `..o${interior.join("")}o..`;
}

/** The elf's rows before the bow is laid over the two columns on the left. */
const ELF_BODY: readonly string[] = [
  ".....oooooo.....",
  "....ohhhhhho....",
  "...ohhhhhhhho...",
  "..ohhhhhhhhhho..",
  "..ohssssssssho..",
  "..ohssessessho..",
  "..ohssssssssho..",
  ".oshsssssssshso.",
  "..ohssssssssho..",
  "..ohtsssssstho..",
  "...ohhhhhhhho...",
  "...occcccccco...",
  elfClothRow(0),
  elfClothRow(1),
  elfClothRow(2),
  elfClothRow(3),
  elfClothRow(4),
  "..occcccccccco..",
  "...occcccccco...",
  "...oll....llo...",
  "...oll....llo...",
  "...oll....llo...",
  "...oll....llo...",
  "..okk......kko..",
];

/** What the bow adds to the left of each row it reaches: the limb, and its string beside the grip. */
const ELF_BOW: Readonly<Record<number, string>> = {
  11: "l",
  12: "l",
  13: "lw",
  14: "lw",
  15: "lw",
  16: "lw",
  17: "l",
  18: "l",
};

/** An archer with a bow, pointed ears and a strap across the cloak. */
const ELF: CharacterDefinition = {
  id: "elf",
  label: "Elf",
  inks: { h: "#e8c86a" },
  grid: ELF_BODY.map((row, index) => {
    const bow = ELF_BOW[index];
    return bow ? [...(bow + row.slice(bow.length))] : [...row];
  }),
};

/** A pale noble in a long cape, with a widow's peak and fangs. */
const VAMPIRE: CharacterDefinition = {
  id: "vampire",
  label: "Vampire",
  inks: { h: "#221e2a", s: "#efe0d6", t: "#cdbcb4", e: "#c8323a" },
  grid: rows(
    "....ohhhhhho....",
    "...ohhhhhhhho...",
    "..ohhhhhhhhhho..",
    "..ohssssssssho..",
    "..ohshhsshhsho..",
    "..osssssssssso..",
    "..ossessssesso..",
    "..osssssssssso..",
    "..ossskwwkssso..",
    "..otssssssssto..",
    "...oooooooooo...",
    "..occcwwwwccco..",
    "..occcwwwwccco..",
    "..occkkkkkkcco..",
    "..occkkwwkkcco..",
    "..occkkkkkkcco..",
    "..occcccccccco..",
    ".occcccccccccco.",
    ".occcccccccccco.",
    ".occcccccccccco.",
    ".occcccccccccco.",
    ".occcccccccccco.",
    ".occcccccccccco.",
    "..okk......kko..",
  ),
};

/** A shuffling figure in a torn shirt, one eye dark and one staring. */
const ZOMBIE: CharacterDefinition = {
  id: "zombie",
  label: "Zombie",
  inks: { s: "#9fbf8f", t: "#789c74", h: "#3d4a3a" },
  grid: rows(
    ".....oooooo.....",
    "....ohhhhhho....",
    "...ohhhhhhhho...",
    "..ohshhsssssho..",
    "..osssssssssso..",
    "..oskkssswwsso..",
    "..osssssssssso..",
    "..osssssssssso..",
    "..otskkkkkssto..",
    "..otssssssssto..",
    "...osssssssso...",
    "...occcccccco...",
    "..occcssccccco..",
    ".soccccccccccos.",
    ".soccsccccsccos.",
    "..occcccccccco..",
    "..occcccccccco..",
    "..occ.cccc.cco..",
    "...olll..lllo...",
    "...olll..lllo...",
    "...osll..llso...",
    "...olll..lllo...",
    "...olll..lllo...",
    "..okk......kko..",
  ),
};

/** A masked figure in a dark hood. */
const ROGUE: CharacterDefinition = {
  id: "rogue",
  label: "Rogue",
  grid: rows(
    "......oooo......",
    ".....occcco.....",
    "....occcccco....",
    "...occcccccco...",
    "..occcccccccco..",
    "..oddddddddddo..",
    "..odssssssssdo..",
    "..odseesseesdo..",
    "..odkkkkkkkkdo..",
    "..odkkkkkkkkdo..",
    "..oddddddddddo..",
    "..occcccccccco..",
    ".occcccccccccco.",
    ".occcdccccdccco.",
    ".occcccccccccco.",
    "..occcccccccco..",
    "..ollllllllllo..",
    "..occcccccccco..",
    "...olll..lllo...",
    "...olll..lllo...",
    "...olll..lllo...",
    "...olll..lllo...",
    "...olll..lllo...",
    "..okk......kko..",
  ),
};

export const CHARACTERS: readonly CharacterDefinition[] = [
  PLANESWALKER,
  WIZARD,
  KNIGHT,
  GOBLIN,
  ELF,
  VAMPIRE,
  ZOMBIE,
  ROGUE,
];

export const CHARACTERS_BY_ID: ReadonlyMap<BannerCharacter, CharacterDefinition> = new Map(
  CHARACTERS.map((character) => [character.id, character]),
);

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

/** Every mark a grid may hold. */
const MARKS = new Set<string>([...CHARACTER_ROLES, "b", "r", "q", "."]);

/**
 * Checks that a grid is the shape it claims: every row has the grid's width
 * and holds only known marks. Returns the first problem found, or null.
 */
export function gridProblem(
  grid: CharacterGrid,
  width = CHARACTER_WIDTH,
  height = CHARACTER_HEIGHT,
): string | null {
  if (grid.length !== height) return `${grid.length} rows instead of ${height}`;
  for (const [index, row] of grid.entries()) {
    if (row.length !== width) return `row ${index} has ${row.length} marks instead of ${width}`;
    for (const mark of row) {
      if (!MARKS.has(mark)) return `row ${index} has an unknown mark ${mark}`;
    }
  }
  return null;
}

/** The inks a character is painted with: the accent's cloth, the fixed roles and the character's own. */
export function characterInks(character: CharacterDefinition, accent: PodAccent): Record<string, string> {
  return { ...ROLE_INKS, c: CLOTH[accent].cloth, d: CLOTH[accent].dark, ...character.inks };
}

/** The character's rows as colors, one per cell; an empty string leaves the scene showing. */
export function characterColors(character: CharacterDefinition, accent: PodAccent): string[][] {
  const inks = characterInks(character, accent);
  return character.grid.map((row) => row.map((mark) => inks[mark] ?? ""));
}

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
