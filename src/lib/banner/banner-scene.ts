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

import type { BannerCharacter, BannerScene, PodAccent } from "@shared/api";

import { ACCENT_APPEARANCE } from "@/lib/pod-skin";

import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  CHARACTERS_BY_ID,
  characterColors,
  characterInks,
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
  /** The character of the account that claimed the name. Null is the shadow with a question mark. */
  character: BannerCharacter | null;
  /** The accent of the character's cloth, or of the shadow's question mark. */
  accent: PodAccent;
};

/** A pen holding colored rows; an empty color leaves the cell open. */
function penOf(colors: readonly (readonly string[])[]): Pen {
  const pen = new Pen(colors[0]?.length ?? 0, colors.length);
  pen.paint(0, 0, colors);
  return pen;
}

/** A character split into what stays still between blinks and the eyes that blink. */
function characterLayers(colors: readonly (readonly string[])[], eyeInk: string): { body: Pen; eyes: Pen } {
  const body = penOf(colors);
  const eyes = new Pen(body.width, body.height);
  for (let y = 0; y < body.height; y += 1) {
    for (let x = 0; x < body.width; x += 1) {
      if (body.get(x, y) === eyeInk) {
        eyes.set(x, y, eyeInk);
        body.clear(x, y);
      }
    }
  }
  return { body, eyes };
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
const MARK_OUTLINE = "#0b0a10";

/**
 * Draws a pod's banner: the scene, with every figure standing on the lip of
 * the ground, in order. The figures are in roster order and at most one
 * roster's worth of them stands.
 */
export function drawPodBanner(options: {
  scene: BannerScene;
  figures: readonly BannerFigure[];
  width: number;
  height?: number;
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

  const layers: FigureLayer[] = [];
  figures.forEach((figure, index) => {
    const x = start + index * step;
    standShadow(background, x, layout.frontStand, scene.shade);
    // Each figure starts its idle at a different moment, so the row does not move as one.
    const delay = -((index * 0.37) % 1.8);

    const definition = figure.character ? CHARACTERS_BY_ID.get(figure.character) : null;
    if (definition) {
      const eye = characterInks(definition, figure.accent).e ?? "#1b1620";
      const { body, eyes } = characterLayers(characterColors(definition, figure.accent), eye);
      layers.push(layer(body, eyes, x, y, true, delay));
      return;
    }

    // The shadow: still, with a question mark floating above it in the accent.
    const shadow = penOf(shadowColors(scene.shadow.body, scene.shadow.rim));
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

/** "a" or "an", chosen for the word that follows. */
function articleFor(word: string): string {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

/** "one thing", "first and second", or "first, second and third". */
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
  figures: readonly Pick<BannerFigure, "name" | "character">[],
): string {
  const where = SCENES_BY_ID.get(scene)?.label;
  const standing: string[] = [];
  let shadows = 0;
  for (const figure of figures) {
    const character = figure.character ? CHARACTERS_BY_ID.get(figure.character) : null;
    if (character) standing.push(`${figure.name} as ${articleFor(character.label)} ${character.label}`);
    else shadows += 1;
  }
  if (shadows === 1) standing.push("one name still to be claimed");
  if (shadows > 1) standing.push(`${shadows} names still to be claimed`);

  return `${podName} in the ${where}: ${listInWords(standing)}`;
}

/**
 * How many columns a banner is drawn with when its box is `ratio` times as
 * wide as it is tall: enough for the box's shape or for its figures, whichever
 * is wider. The box is then given that many columns to its 40 rows, so its
 * cells stay square however wide the roster is.
 */
export function bannerColumns(ratio: number, figures = 0): number {
  return Math.max(podBannerColumns(figures), Math.round(ratio * BANNER_ROWS));
}
