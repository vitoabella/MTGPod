import type { ManaColor } from "@shared/api";

/**
 * Pixel commander sprites.
 *
 * Every commander is drawn on a 16 by 16 grid from a hash of its Scryfall id and
 * its name, so a card always gets the same creature and two cards almost never
 * share one. The rules pick a silhouette, a head, eyes and a set of features
 * (horns or ears, wings, a tail, shoulder spikes) and place them on the grid;
 * the colors come from the card's color identity. Everything is flat: whole
 * cells, one color each, no gradients and no curves.
 */

/** The sprite grid: 16 by 16 cells, the cabinet's own pixel. */
export const SPRITE_GRID = 16;

/** How a cell is painted. The first four come from the card's colors. */
export type SpriteTint = "body" | "shade" | "accent" | "trim" | "eye";

export type SpriteCell = {
  x: number;
  y: number;
  tint: SpriteTint;
};

export type SpritePalette = Readonly<Record<SpriteTint, string>>;

export type SpriteTraits = {
  /** The outline of the body. */
  silhouette: "round" | "tall" | "wide";
  /** How many horns stand above the head; none when it has ears or wings. */
  horns: number;
  /** Little ears at the sides of the head. */
  ears: boolean;
  /** A wing on each side of the body. */
  wings: boolean;
  /** A tail off one hip. */
  tail: boolean;
  /** How many spikes stand on the shoulders; none on winged or horned creatures. */
  spikes: number;
  /** One eye or two. */
  eyes: 1 | 2;
  /** How many feet the creature stands on. */
  feet: number;
  /** A band of the second color across the body. */
  band: boolean;
};

export type SpriteSpec = {
  /** The card id and name the sprite was drawn from. */
  seed: string;
  /** The color identity that shaped the palette, in the card's own order. */
  colors: ManaColor[];
  palette: SpritePalette;
  /** The painted cells, sorted by row then column. */
  cells: SpriteCell[];
  traits: SpriteTraits;
};

/** The card fields a sprite needs; a whole CommanderCard satisfies this. */
export type SpriteCard = {
  id: string;
  name: string;
  colorIdentity: readonly ManaColor[];
};

/**
 * The five mana colors as a sprite reads them. The values mirror the design's
 * mana colors; black is lifted in the body because #1d1b22 would vanish on the
 * cabinet ground, so its true value stays in the shade while the body takes a
 * lighter step of the same gray-violet. Each color has an `accent` one step
 * brighter, for features that must read against the body.
 */
const MANA_SWATCHES: Readonly<Record<ManaColor, { body: string; shade: string; accent: string }>> = {
  W: { body: "#f1ead0", shade: "#b5ad92", accent: "#fffce9" },
  U: { body: "#3b9ae1", shade: "#1e5c89", accent: "#82c8f5" },
  B: { body: "#6b6478", shade: "#1d1b22", accent: "#a9a2b6" },
  R: { body: "#ef4b3a", shade: "#8f2419", accent: "#ff9384" },
  G: { body: "#3fa65b", shade: "#1f6135", accent: "#8ad7a1" },
};

/** A colorless commander is drawn in the cabinet's quiet grays. */
const COLORLESS_SWATCH = { body: "#8f8a78", shade: "#3c3a33", accent: "#c9c2a9" } as const;

/** Eyes are cabinet black on a bright head and cream on a dark one. */
const EYE_DARK = "#0a0a0f";
const EYE_LIGHT = "#f4efdc";

const MANA_ORDER: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

function isManaColor(value: unknown): value is ManaColor {
  return typeof value === "string" && (MANA_ORDER as readonly string[]).includes(value);
}

/** FNV-1a over id and name: the seed every part and placement comes from. */
function seedHash(seed: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Mulberry32: a small deterministic generator, so one seed gives one creature. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relative luminance of a #rrggbb color, for choosing an eye ink. */
function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** The card's colors, in the card's own order, without repeats and at most three. */
function colorsOf(card: SpriteCard): ManaColor[] {
  const colors: ManaColor[] = [];
  for (const color of card.colorIdentity) {
    if (isManaColor(color) && !colors.includes(color) && colors.length < 3) colors.push(color);
  }
  return colors;
}

/**
 * The palette a color identity paints with. The first color is the body, the
 * second rides on the head, the features and a band of the body, the third on
 * the wings and feet; a colorless commander takes the grays.
 */
function paletteFor(colors: readonly ManaColor[]): { palette: SpritePalette } {
  const [first, second, third] = colors;
  const primary = first ? MANA_SWATCHES[first] : COLORLESS_SWATCH;
  const secondary = second ? MANA_SWATCHES[second] : null;
  const tertiary = third ? MANA_SWATCHES[third] : null;

  const body = primary.body;
  const shade = primary.shade;
  const accent = secondary ? secondary.body : primary.accent;
  const trim = tertiary ? tertiary.body : secondary ? secondary.accent : primary.accent;

  // The head is always the accent step, so it reads apart from the torso.
  return { palette: { body, shade, accent, trim, eye: luminance(accent) > 0.42 ? EYE_DARK : EYE_LIGHT } };
}

/** A growable 16 by 16 canvas: the last tint written to a cell wins. */
function createCanvas() {
  const cells = new Map<string, SpriteTint>();

  return {
    put(x: number, y: number, tint: SpriteTint) {
      if (x < 0 || y < 0 || x >= SPRITE_GRID || y >= SPRITE_GRID) return;
      cells.set(`${x},${y}`, tint);
    },
    toCells(): SpriteCell[] {
      return [...cells.entries()]
        .map(([key, tint]) => {
          const [x, y] = key.split(",").map(Number);
          return { x, y, tint };
        })
        .sort((a, b) => a.y - b.y || a.x - b.x);
    },
  };
}

/**
 * The sprite for a commander. Id and name are the only things hashed, so the
 * same card always gets the same creature; the colors only paint it.
 */
export function spriteForCard(card: SpriteCard): SpriteSpec {
  const seed = `${card.id}\u0000${card.name}`;
  const random = makeRandom(seedHash(seed));
  const colors = colorsOf(card);
  const { palette } = paletteFor(colors);
  const canvas = createCanvas();

  const chance = (probability: number) => random() < probability;
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));

  // The silhouette decides how tall and how wide the body is.
  const silhouetteRoll = random();
  const silhouette: SpriteTraits["silhouette"] =
    silhouetteRoll < 0.34 ? "round" : silhouetteRoll < 0.67 ? "tall" : "wide";

  const bodyWidth = clamp(
    (silhouette === "wide" ? 8 : silhouette === "tall" ? 5 : 6) + between(0, 1),
    5,
    9,
  );
  const bodyHeight = clamp(
    (silhouette === "tall" ? 7 : silhouette === "wide" ? 5 : 6) + between(0, 1),
    5,
    8,
  );
  const headWidth = clamp(4 + between(0, 2), 4, 6);
  const headHeight = clamp(3 + between(0, 1), 3, 4);
  const feetRows = between(1, 2);

  // Stack head, body and feet, then center the whole creature on the grid.
  const totalHeight = headHeight + bodyHeight + feetRows;
  const headTop = Math.max(1, Math.floor((SPRITE_GRID - totalHeight) / 2));
  const headBottom = headTop + headHeight - 1;
  const bodyTop = headBottom + 1;
  const bodyBottom = bodyTop + bodyHeight - 1;

  const bodyLeft = clamp(
    Math.round((SPRITE_GRID - bodyWidth) / 2) + between(-1, 1),
    1,
    SPRITE_GRID - 1 - bodyWidth,
  );
  const bodyRight = bodyLeft + bodyWidth - 1;
  const waist = bodyTop + Math.floor((bodyHeight - 1) / 2);
  const headLeft = clamp(
    bodyLeft + Math.round((bodyWidth - headWidth) / 2) + between(-1, 1),
    1,
    SPRITE_GRID - 1 - headWidth,
  );
  const headRight = headLeft + headWidth - 1;

  // The body narrows from the shoulders to the hips; wings and the tail hang
  // off whichever row they meet.
  const maxInset = silhouette === "wide" ? 2 : 1;
  const bodyInsetAt = (y: number) =>
    Math.round(((y - bodyTop) / Math.max(1, bodyHeight - 1)) * maxInset);

  // Features. Wings and horns both change the outline, so they do not stack.
  const wings = chance(0.4);
  const hornRoll = random();
  const horns = wings ? 0 : hornRoll < 0.45 ? 0 : hornRoll < 0.8 ? 2 : 1;
  const ears = horns === 0 && !wings && chance(0.5);
  const tail = chance(wings ? 0.25 : 0.55);
  const eyes: SpriteTraits["eyes"] = headWidth >= 5 && chance(0.8) ? 2 : 1;
  const feet = between(2, 3);
  const band = colors.length > 1 || chance(0.35);
  const featureTint: SpriteTint = colors.length > 2 ? "trim" : "accent";

  // Shoulder spikes stand on the body's top row, clear of the head.
  const spikeSpots = [bodyLeft, bodyRight].filter((x) => x < headLeft || x > headRight);
  const spikes = wings || horns > 0 ? [] : spikeSpots.slice(0, between(0, 2));

  // The tail trails off one hip, out and then up.
  if (tail) {
    const side = chance(0.5) ? -1 : 1;
    const row = bodyBottom - 1;
    const inset = bodyInsetAt(row);
    const edgeX = side < 0 ? bodyLeft + inset - 1 : bodyRight - inset + 1;
    const tipX = side < 0 ? edgeX - 1 : edgeX + 1;
    canvas.put(edgeX, row, featureTint);
    canvas.put(edgeX, row - 1, featureTint);
    canvas.put(tipX, row - 1, featureTint);
    canvas.put(tipX, row - 2, featureTint);
  }

  // Wings reach out from the waist, tapering one cell per row away from it.
  if (wings) {
    const reach = between(2, 3);
    const span = between(1, 2);
    for (let offset = -span; offset <= span; offset += 1) {
      const row = waist + offset;
      const inset = bodyInsetAt(row);
      const reachHere = Math.max(1, reach - Math.abs(offset));
      for (let step = 1; step <= reachHere; step += 1) {
        canvas.put(bodyLeft + inset - step, row, featureTint);
        canvas.put(bodyRight - inset + step, row, featureTint);
      }
    }
  }

  // The body: widest at the shoulders, narrowing toward the hips.
  const bandY = clamp(bodyBottom - 2, bodyTop + 1, bodyBottom - 1);
  for (let y = bodyTop; y <= bodyBottom; y += 1) {
    const taper = bodyInsetAt(y);
    for (let x = bodyLeft + taper; x <= bodyRight - taper; x += 1) {
      canvas.put(x, y, band && y === bandY ? "accent" : "body");
    }
  }

  // Feet stand under the hips, in the third color or in the body's own shade.
  const footTint: SpriteTint = colors.length > 2 ? "trim" : "shade";
  const hipLeft = bodyLeft + maxInset;
  const hipRight = bodyRight - maxInset;
  const footSpots =
    feet === 2
      ? [hipLeft, hipRight]
      : [hipLeft, hipLeft + Math.floor((hipRight - hipLeft) / 2), hipRight];
  for (const footX of footSpots) {
    for (let row = 1; row <= feetRows; row += 1) canvas.put(footX, bodyBottom + row, footTint);
  }

  // Spikes on the shoulders, one cell above the body's top row.
  for (const spikeX of spikes) canvas.put(spikeX, bodyTop - 1, featureTint);

  // The head sits straight on the shoulders; its bottom row is a dark jaw line.
  for (let y = headTop; y <= headBottom; y += 1) {
    for (let x = headLeft; x <= headRight; x += 1) {
      canvas.put(x, y, y === headBottom ? "shade" : "accent");
    }
  }

  // Ears at the sides of the head when there are no horns to answer for. Ears
  // and horns take the shade so they read against the lighter head.
  if (ears) {
    const earRow = headTop + 1;
    canvas.put(headLeft - 1, earRow, "shade");
    canvas.put(headRight + 1, earRow, "shade");
  }

  // Horns rise from the crown: one at the middle, or two at the corners.
  const hornHeight = headTop >= 2 && horns === 2 ? between(1, 2) : 1;
  if (horns === 1) {
    const hornX = headLeft + Math.floor(headWidth / 2);
    for (let step = 1; step <= hornHeight; step += 1) canvas.put(hornX, headTop - step, "shade");
  } else if (horns === 2) {
    for (let step = 1; step <= hornHeight; step += 1) {
      canvas.put(headLeft, headTop - step, "shade");
      canvas.put(headRight, headTop - step, "shade");
    }
  }

  // The face: two eyes with a gap between them, or one wide eye.
  const eyeRow = headTop + (headHeight >= 4 ? 2 : 1);
  const eyeWidth = eyes === 1 && headWidth >= 5 && chance(0.4) ? 2 : 1;
  if (eyes === 2) {
    for (let step = 0; step < eyeWidth; step += 1) {
      canvas.put(headLeft + 1 + step, eyeRow, "eye");
      canvas.put(headRight - eyeWidth + step, eyeRow, "eye");
    }
  } else {
    const eyeX = headLeft + Math.floor((headWidth - eyeWidth) / 2);
    for (let step = 0; step < eyeWidth; step += 1) canvas.put(eyeX + step, eyeRow, "eye");
  }

  return {
    seed,
    colors,
    palette,
    cells: canvas.toCells(),
    traits: { silhouette, horns, ears, wings, tail, spikes: spikes.length, eyes, feet, band },
  };
}

/** A sprite's cells as one comparable line, for tests and for cache keys. */
export function spriteSignature(spec: SpriteSpec): string {
  return spec.cells.map((cell) => `${cell.x},${cell.y},${cell.tint}`).join(" ");
}
