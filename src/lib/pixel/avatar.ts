/**
 * The character of a player card: one figure built from parts.
 *
 * A character is drawn on the same 16 by 24 grid as every figure that stands
 * in a pod's banner, so it idles beside the shadows and lines up with them.
 * It is not drawn by hand as one picture. It is assembled: a head, the body
 * of one of four builds, and one of six hair styles laid over the head. The
 * skin is a pair of inks, so the same build can be a person, a goblin or
 * something from the Blind Eternities.
 *
 * A mark names a role rather than a color: `s` and `t` are the skin and its
 * shade, `c` and `d` the cloth, which takes the accent of the name the
 * character stands for, and `h` and `j` the hair and the dark line where it
 * meets the forehead. Everything comes from the Cabinet 64.
 */

import type { CardBody, CardHair, CardSkin, PodAccent } from "@shared/api";

import { clothFor } from "@/lib/banner/characters";
import { PALETTE } from "@/lib/pixel/palette";
import type { ColorRows } from "@/lib/pixel/picture";

/** The grid every character stands on. */
export const AVATAR_WIDTH = 16;
export const AVATAR_HEIGHT = 24;

/** Rows of marks, top row first. */
export type MarkRows = readonly (readonly string[])[];

function rows(...lines: string[]): string[][] {
  return lines.map((line) => [...line]);
}

/** The head every build shares: a round face, two eyes, a small mouth and a neck. Ten rows. */
const HEAD: string[][] = rows(
  ".....oooooo.....",
  "....osssssso....",
  "...osssssssso...",
  "...osssssssso...",
  "...osesssseso...",
  "...osssssssso...",
  "...osssttssso...",
  "...osssssssso...",
  "....osssssso....",
  ".....otttto.....",
);

/** One build: its rows under the head, and the row its head starts on. */
type BodyDefinition = {
  label: string;
  /** Where the head's top row stands in the figure. Taller hair needs room above it. */
  headTop: number;
  /** The body, from the shoulders down to the boots. */
  rows: string[][];
};

const STURDY: BodyDefinition = {
  label: "Sturdy",
  headTop: 2,
  rows: rows(
    "..oooooooooooo..",
    ".ococcccccccoco.",
    ".ococcccccccoco.",
    ".ococcccccccoco.",
    ".osoccccccccoso.",
    "..oobbbmmbbboo..",
    "...oddddddddo...",
    "...oddd..dddo...",
    "...oddd..dddo...",
    "...oddd..dddo...",
    "...okkk..kkko...",
    "..okkkk..kkkko..",
  ),
};

const SLIM: BodyDefinition = {
  label: "Slim",
  headTop: 2,
  rows: rows(
    "..oooooooooooo..",
    "..ococcccccoco..",
    "..ococcccccoco..",
    "..ococcccccoco..",
    "..osoccccccoso..",
    "....obbbbbbo....",
    "....oddddddo....",
    "....odd..ddo....",
    "....odd..ddo....",
    "....odd..ddo....",
    "....okk..kko....",
    "...okkk..kkko...",
  ),
};

const BROAD: BodyDefinition = {
  label: "Broad",
  headTop: 2,
  rows: rows(
    ".oooooooooooooo.",
    "ococccccccccoco",
    "ococccccccccoco",
    "ococccccccccoco",
    "osocccccccccoso",
    ".oobbbbbbbbbboo.",
    "..oddddddddddo..",
    "..odddd..ddddo..",
    "..odddd..ddddo..",
    "..okkkk..kkkko..",
    ".ookkkk..kkkkoo.",
    "okkkkkk..kkkkkko",
  ),
};

const SHORT: BodyDefinition = {
  label: "Short",
  headTop: 5,
  rows: rows(
    "..oooooooooooo..",
    "..ococcccccoco..",
    "..osoccccccoso..",
    "....obbbbbbo....",
    "....oddddddo....",
    "....odd..ddo....",
    "....odd..ddo....",
    "....okk..kko....",
    "...okkk..kkko...",
  ),
};

const BODIES: Record<CardBody, BodyDefinition> = {
  slim: SLIM,
  sturdy: STURDY,
  broad: BROAD,
  short: SHORT,
};

/** One hair style: the rows laid over the head, and the row they start on, counted from the head's top. */
type HairDefinition = {
  label: string;
  top: number;
  /** Hair `h`, its dark line `j` and the outline `o`. A dot leaves the head as it is. */
  rows: string[][];
};

const SHORT_HAIR: HairDefinition = {
  label: "Short",
  top: -1,
  rows: rows(
    "....oooooooo....",
    "...ohhhhhhhho...",
    "...ohhhhhhhho...",
    "..ohhhhhhhhhho..",
    "..ojjjjjjjjjjo..",
    "...oh......ho...",
    "...oh......ho...",
  ),
};

const LONG_HAIR: HairDefinition = {
  label: "Long",
  top: -1,
  rows: rows(
    "....oooooooo....",
    "...ohhhhhhhho...",
    "..ohhhhhhhhhho..",
    ".ohhhhhhhhhhhho.",
    ".ohhjjjjjjjjhho.",
    ".ohh........hho.",
    ".ohh........hho.",
    ".ohh........hho.",
    ".ohh........hho.",
    ".ohho......ohho.",
    ".ohhhottttohhho.",
  ),
};

const SPIKY_HAIR: HairDefinition = {
  label: "Spiky",
  top: -2,
  rows: rows(
    "...oo..oo..oo...",
    "..ohhoohhoohho..",
    "...ohhhhhhhho...",
    "..ohhhhhhhhhho..",
    "..ohhhhhhhhhho..",
    "..ojjjjjjjjjjo..",
    "...oh......ho...",
    "...oh......ho...",
  ),
};

/** A bare head with one cell of light on it, where a fringe would otherwise fall. */
const BALD_HAIR: HairDefinition = {
  label: "Bald",
  top: 0,
  rows: rows(
    "................",
    "......w.........",
  ),
};

const BUN_HAIR: HairDefinition = {
  label: "Bun",
  top: -2,
  rows: rows(
    "......oooo......",
    ".....ohhhho.....",
    "....ohhhhhho....",
    "...ohhhhhhhho...",
    "...ohhhhhhhho...",
    "...ojjjjjjjjo...",
    "...oh......ho...",
    "...oh......ho...",
  ),
};

const CURLY_HAIR: HairDefinition = {
  label: "Curly",
  top: -2,
  rows: rows(
    "....oooooooo....",
    "..oohhhhhhhhoo..",
    ".ohhhhhhhhhhhho.",
    ".ohhhhhhhhhhhho.",
    ".ohhhhhhhhhhhho.",
    ".ohhjjjjjjjjhho.",
    ".ohh........hho.",
    ".ohh........hho.",
    ".ohh........hho.",
    "..ohh......hho..",
  ),
};

const HAIRS: Record<CardHair, HairDefinition> = {
  short: SHORT_HAIR,
  long: LONG_HAIR,
  spiky: SPIKY_HAIR,
  bald: BALD_HAIR,
  bun: BUN_HAIR,
  curly: CURLY_HAIR,
};

/** One skin: the ink of the skin, the darker ink of its shade, and the ink of the eyes that reads on it. */
type SkinDefinition = {
  label: string;
  skin: string;
  shade: string;
  eye: string;
};

const SKINS: Record<CardSkin, SkinDefinition> = {
  pale: { label: "Pale", skin: PALETTE.pale, shade: PALETTE.skin, eye: PALETTE.ink },
  light: { label: "Light", skin: PALETTE.skin, shade: PALETTE.skinDark, eye: PALETTE.ink },
  tan: { label: "Tan", skin: PALETTE.skinDark, shade: PALETTE.bronze, eye: PALETTE.ink },
  brown: { label: "Brown", skin: PALETTE.leather, shade: PALETTE.umber, eye: PALETTE.white },
  green: { label: "Green", skin: PALETTE.goblin, shade: PALETTE.goblinDark, eye: PALETTE.ink },
  sage: { label: "Sage", skin: PALETTE.sage, shade: PALETTE.sageDark, eye: PALETTE.ink },
  blue: { label: "Blue", skin: PALETTE.skyBlue, shade: PALETTE.sea, eye: PALETTE.ink },
  violet: { label: "Violet", skin: PALETTE.lavender, shade: PALETTE.lavenderDark, eye: PALETTE.ink },
  ember: { label: "Ember", skin: PALETTE.flame, shade: PALETTE.redDark, eye: PALETTE.ink },
  stone: { label: "Stone", skin: PALETTE.faint, shade: PALETTE.stone, eye: PALETTE.ink },
};

/** The three parts a character is built from. */
export type AvatarParts = {
  body: CardBody;
  hair: CardHair;
  skin: CardSkin;
};

export function bodyLabel(body: CardBody): string {
  return BODIES[body].label;
}

export function hairLabel(hair: CardHair): string {
  return HAIRS[hair].label;
}

export function skinLabel(skin: CardSkin): string {
  return SKINS[skin].label;
}

/** The two inks a skin is painted with: the skin and its shade, for a swatch. */
export function skinSwatch(skin: CardSkin): { skin: string; shade: string } {
  const definition = SKINS[skin];
  return { skin: definition.skin, shade: definition.shade };
}

/** The ink of the eyes, which blink on their own in a banner. */
export function avatarEyeInk(skin: CardSkin): string {
  return SKINS[skin].eye;
}

/**
 * The cells of a character's eyes, as [column, row] on its grid. A banner
 * blinks these cells and no others: for most skins the eyes' ink is the
 * outline's own, so finding the eyes by their color would blink the outline.
 */
export function avatarEyeCells(parts: AvatarParts): [number, number][] {
  const cells: [number, number][] = [];
  avatarMarks(parts).forEach((row, y) => {
    row.forEach((mark, x) => {
      if (mark === "e") cells.push([x, y]);
    });
  });
  return cells;
}

function emptyGrid(): string[][] {
  return Array.from({ length: AVATAR_HEIGHT }, () => new Array<string>(AVATAR_WIDTH).fill("."));
}

/** Copies rows of marks onto the grid; a dot leaves the cell as it is. */
function lay(grid: string[][], top: number, marks: readonly (readonly string[])[]): void {
  marks.forEach((row, offsetY) => {
    row.forEach((mark, offsetX) => {
      if (mark !== ".") grid[top + offsetY]![offsetX] = mark;
    });
  });
}

/** The character's marks: a head on a body, under its hair. */
export function avatarMarks(parts: AvatarParts): string[][] {
  const body = BODIES[parts.body];
  const hair = HAIRS[parts.hair];
  const grid = emptyGrid();
  lay(grid, body.headTop, HEAD);
  lay(grid, body.headTop + HEAD.length, body.rows);
  lay(grid, body.headTop + hair.top, hair.rows);
  return grid;
}

/** Every inks a character is painted with, for one accent. */
function avatarInks(parts: AvatarParts, accent: PodAccent): Record<string, string> {
  const skin = SKINS[parts.skin];
  const cloth = clothFor(accent);
  return {
    o: PALETTE.ink,
    s: skin.skin,
    t: skin.shade,
    e: skin.eye,
    c: cloth.cloth,
    d: cloth.dark,
    b: PALETTE.leather,
    m: PALETTE.metal,
    k: PALETTE.umber,
    h: PALETTE.hair,
    j: PALETTE.black,
    w: PALETTE.glow,
  };
}

function paint(marks: readonly (readonly string[])[], inks: Record<string, string>): ColorRows {
  return marks.map((row) => row.map((mark) => inks[mark] ?? ""));
}

/** The character's rows as colors, one per cell; an empty string leaves what is behind it showing. */
export function avatarColors(parts: AvatarParts, accent: PodAccent): ColorRows {
  return paint(avatarMarks(parts), avatarInks(parts, accent));
}

/** The rows of the full figure a portrait is cut from: two rows of air, the head and the shoulders. */
const PORTRAIT_FIRST = -2;

/** A character's portrait: 16 by 16 cells, the head and shoulders of the figure itself. */
export function avatarPortraitColors(parts: AvatarParts, accent: PodAccent): ColorRows {
  const marks = avatarMarks(parts);
  const first = BODIES[parts.body].headTop + PORTRAIT_FIRST;
  const portrait = marks.slice(first, first + 16).map((row) => [...row]);

  // The shoulders end on an outline, so the portrait closes like the ones drawn by hand.
  const last = portrait.length - 1;
  for (let x = 0; x < AVATAR_WIDTH; x += 1) {
    portrait[last]![x] = portrait[last - 1]![x] === "." ? "." : "o";
  }
  return paint(portrait, avatarInks(parts, accent));
}

/** The marks a character's grid may hold. */
export const AVATAR_MARKS: ReadonlySet<string> = new Set(["o", "s", "t", "e", "c", "d", "b", "m", "k", "h", "j", "w", "."]);

/**
 * Checks that a character is the shape it claims: 16 by 24, known marks, and
 * built inside its grid. Returns the first problem found, or null.
 */
export function avatarProblem(parts: AvatarParts): string | null {
  const marks = avatarMarks(parts);
  if (marks.length !== AVATAR_HEIGHT) return `${marks.length} rows instead of ${AVATAR_HEIGHT}`;
  for (const [index, row] of marks.entries()) {
    if (row.length !== AVATAR_WIDTH) return `row ${index} has ${row.length} marks instead of ${AVATAR_WIDTH}`;
    for (const mark of row) {
      if (!AVATAR_MARKS.has(mark)) return `row ${index} has an unknown mark ${mark}`;
    }
  }
  return null;
}

/** Every color every character can be painted with, in every accent, for the palette test. */
export function avatarColorRange(): string[] {
  const colors = new Set<string>();
  for (const skin of Object.keys(SKINS) as CardSkin[]) {
    for (const accent of ["gold", "white", "blue", "black", "red", "green"] as const) {
      for (const color of Object.values(avatarInks({ body: "sturdy", hair: "short", skin }, accent))) {
        colors.add(color);
      }
    }
  }
  return [...colors];
}
