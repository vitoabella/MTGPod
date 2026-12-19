/**
 * What stands in a pod's banner, and where.
 *
 * A banner is 40 cells tall and as wide as its box. The scene fills it, and
 * every name on the pod's roster stands side by side on the lip of the
 * ground, in roster order: the character of the account that claimed the
 * name, or, for a name nobody has claimed or whose account has chosen no
 * character yet, a still shadow with a question mark floating above it.
 *
 * A small pod stands with a little air between its figures. As the roster
 * grows the figures stand closer, and a banner that would still be too narrow
 * for them is drawn wider and shorter rather than letting them hide each
 * other, so a full roster stays readable even on a phone.
 */

import type { BannerScene, PodAccent } from "@shared/api";

import type { BadgeInks } from "@/lib/awards/badges";
import { mirrorRows } from "@/lib/pixel/picture";
import { glyphCells, type GlyphName } from "@/lib/pixel/glyphs";
import { avatarColors, avatarEyeCells, type AvatarParts } from "@/lib/pixel/avatar";
import { PALETTE } from "@/lib/pixel/palette";
import { COVER_SCALES } from "@/lib/pixel/scale";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";

import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  questionMarkColors,
  shadowColors,
} from "./characters";
import { Pen, type PixelShapes } from "./pen";
import { layoutFor, SCENES_BY_ID } from "./scenes";

/** The height of every banner, in cells. The width follows the box and the roster. */
export const BANNER_ROWS = 40;

/** The narrowest banner, drawn before the banner has a box to measure. */
export const BANNER_MIN_COLUMNS = 76;

/** The air kept between the end figures and each edge of the banner. */
export const BANNER_MARGIN = 2;

/** One figure that stands in the scene, apart from it. */
export type FigureLayer = {
  /** The figure's cells, in its own box. */
  shapes: PixelShapes;
  /** The eyes, which blink on their own; absent for a figure without eyes. */
  blink?: PixelShapes;
  /** Where the figure's top-left cell stands in the scene. */
  x: number;
  y: number;
  /** True for a figure that idles with a bob; a shadow stands still. */
  bob: boolean;
  /** How far into its idle the figure already is, in seconds. */
  delay: number;
};

export type BannerDrawing = {
  width: number;
  height: number;
  /** The scene and the shadows under the figures. */
  background: PixelShapes;
  /** The figures, from left to right. A figure is drawn over the right edge of the one before it. */
  layers: FigureLayer[];
};

/** One roster name as it stands in the pod's banner. */
export type BannerFigure = {
  /** The roster name, for the picture's description. */
  name: string;
  /** The character of the account that claimed the name, built from its player card. Null is the shadow with a question mark. */
  avatar: AvatarParts | null;
  /** The accent of the character's cloth, or of the shadow's question mark. */
  accent: PodAccent;
};

/** A pen holding colored rows; an empty color leaves the cell open. */
function penOf(colors: readonly (readonly string[])[]): Pen {
  const pen = new Pen(colors[0]?.length ?? 0, colors.length);
  pen.paint(0, 0, colors);
  return pen;
}

/**
 * A character split into what stays still between blinks and the eyes that
 * blink. The eyes are the cells the character marks as its eyes, not every
 * cell of the eyes' ink: for most skins that ink is the outline's own, and
 * the outline stays put while the eyes blink. `mirrored` says the figure has
 * been turned around, so each eye stands at the other end of its row.
 */
function characterLayers(
  colors: readonly (readonly string[])[],
  eyes: readonly (readonly [number, number])[],
  mirrored: boolean,
): { body: Pen; eyes: Pen } {
  const body = penOf(mirrored ? mirrorRows(colors) : colors);
  const layer = new Pen(body.width, body.height);
  for (const [x, y] of eyes) {
    const column = mirrored ? body.width - 1 - x : x;
    const color = body.get(column, y);
    if (!color) continue;
    layer.set(column, y, color);
    body.clear(column, y);
  }
  return { body, eyes: layer };
}

/** A flat shadow on the row a figure stands on, a little narrower than the figure. */
function standShadow(pen: Pen, x: number, stand: number, shade: string): void {
  pen.rect(x + 3, stand, 10, 1, shade);
}

function layer(body: Pen, eyes: Pen | null, x: number, y: number, bob: boolean, delay: number): FigureLayer {
  const blink = eyes ? eyes.shapes() : [];
  return { shapes: body.shapes(), blink: blink.length > 0 ? blink : undefined, x, y, bob, delay };
}

/** How far apart two neighbors stand, from the left edge of one to the left edge of the next. */
export function figureStep(count: number): number {
  if (count <= 4) return CHARACTER_WIDTH + 2;
  if (count <= 8) return CHARACTER_WIDTH;
  // The outermost column of a figure is usually open, so a two-cell overlap costs no one a face.
  return CHARACTER_WIDTH - 2;
}

/** The columns a row of `count` figures takes, with air at each end. */
export function rowColumns(count: number): number {
  if (count <= 0) return 0;
  return 2 * BANNER_MARGIN + CHARACTER_WIDTH + (count - 1) * figureStep(count);
}

/**
 * The narrowest banner that holds `count` figures side by side. A banner is
 * never drawn narrower than this, whatever its box.
 */
export function podBannerColumns(count: number): number {
  return Math.max(BANNER_MIN_COLUMNS, rowColumns(count));
}

/** The question mark's outline, the same ink as every figure's outline. */
const MARK_OUTLINE = PALETTE.ink;

/**
 * Draws a pod's banner: the scene, with every figure standing on the lip of
 * the ground, in order. The figures are in roster order and at most one
 * roster's worth of them stands.
 *
 * `facing` turns the figures on the left to face the ones on the right, for
 * a pair that stands together. `emblem` draws a glyph between the two middle
 * figures, at the height of their chests.
 */
export function drawPodBanner(options: {
  scene: BannerScene;
  figures: readonly BannerFigure[];
  width: number;
  height?: number;
  facing?: boolean;
  emblem?: { name: GlyphName; inks?: BadgeInks };
}): BannerDrawing {
  const { scene: sceneId, figures } = options;
  const height = options.height ?? BANNER_ROWS;
  const scene = SCENES_BY_ID.get(sceneId);
  if (!scene) throw new Error(`Unknown banner scene: ${sceneId}`);

  const layout = layoutFor(height);
  const background = new Pen(options.width, height);
  scene.draw(background, layout);

  // A banner narrower than its row is drawn as if it were that wide, so no figure is cut off.
  const width = Math.max(options.width, rowColumns(figures.length));
  const step = figureStep(figures.length);
  const start = Math.floor(width / 2) - Math.floor(rowColumns(figures.length) / 2) + BANNER_MARGIN;
  const y = layout.frontStand - CHARACTER_HEIGHT;

  if (options.emblem && figures.length >= 2) {
    const middle = start + Math.floor(figures.length / 2) * step;
    const cells = glyphCells(options.emblem.name, options.emblem.inks);
    for (const cell of cells) {
      background.rect(middle - 6 + cell.x, y + 9 + cell.y, cell.w, 1, cell.color);
    }
  }

  const layers: FigureLayer[] = [];
  figures.forEach((figure, index) => {
    const x = start + index * step;
    standShadow(background, x, layout.frontStand, scene.shade);
    // Each figure starts its idle at a different moment, so the row does not move as one.
    const delay = -((index * 0.37) % 1.8);
    const mirrored = options.facing === true && index < figures.length / 2;

    if (figure.avatar) {
      const colors = avatarColors(figure.avatar, figure.accent);
      const { body, eyes } = characterLayers(colors, avatarEyeCells(figure.avatar), mirrored);
      layers.push(layer(body, eyes, x, y, true, delay));
      return;
    }

    // The shadow: still, with a question mark floating above it in the accent.
    const shadowColorsRows = shadowColors(scene.shadow.body, scene.shadow.rim);
    const shadow = penOf(mirrored ? mirrorRows(shadowColorsRows) : shadowColorsRows);
    layers.push(layer(shadow, null, x, y, false, 0));
    const mark = penOf(questionMarkColors(ACCENT_APPEARANCE[figure.accent].color, MARK_OUTLINE));
    layers.push({
      shapes: mark.shapes(),
      x: x + Math.floor(CHARACTER_WIDTH / 2) - Math.floor(mark.width / 2),
      y: y - mark.height - 1,
      bob: true,
      delay: -0.9,
    });
  });

  return { width, height, background: background.shapes(), layers };
}

/** "first", "first and second", or "first, second and third". */
function listInWords(parts: readonly string[]): string {
  if (parts.length === 0) return "nobody";
  if (parts.length === 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * What a pod's banner says about itself, for anyone who hears the page rather
 * than sees it: where the pod stands and who stands there. A name that stands
 * as a shadow is counted rather than named, because it is there to be claimed.
 */
export function podBannerLabel(
  podName: string,
  scene: BannerScene,
  figures: readonly Pick<BannerFigure, "name" | "avatar">[],
): string {
  const where = SCENES_BY_ID.get(scene)?.label;
  const characters = figures.filter((figure) => figure.avatar !== null).map((figure) => figure.name);
  const shadows = figures.length - characters.length;

  const parts: string[] = [];
  if (characters.length === 1) parts.push(`${characters[0]} as their own character`);
  if (characters.length > 1) parts.push(`${listInWords(characters)} as their own characters`);
  if (shadows === 1) parts.push("one name still to be claimed");
  if (shadows > 1) parts.push(`${shadows} names still to be claimed`);

  return `${podName} in the ${where}: ${parts.length === 0 ? "nobody" : listInWords(parts)}`;
}

/**
 * How many CSS pixels a cell of a scene takes: the whole number, of those a
 * scene is drawn at, that brings it closest to `target` times as wide as it
 * is tall while whole cells still fill a box `width` pixels wide and at least
 * `minColumns` columns. A box too narrow for a wide pixel gets the next one
 * down, so a full roster is never cut off.
 */
export function coverScale(width: number, minColumns: number, target: number): number {
  let best = COVER_SCALES[COVER_SCALES.length - 1] ?? 2;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const scale of COVER_SCALES) {
    const columns = Math.floor(width / scale);
    if (columns < minColumns) continue;
    const cost = Math.abs(columns / BANNER_ROWS - target);
    if (cost < bestCost) {
      best = scale;
      bestCost = cost;
    }
  }
  return best;
}
