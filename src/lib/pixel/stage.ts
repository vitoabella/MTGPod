/**
 * A stage: a corner of one of the pod's scenes with a few figures standing
 * in it, drawn like the banner but apart from it. The most-paired pair stands
 * on one, facing each other with a glyph between them.
 *
 * The stage is drawn in whole cells and shown at a whole number of pixels a
 * cell, so it obeys the same rule as every other picture on the page.
 */

import type { BannerScene } from "@shared/api";

import { Pen, type PixelShapes } from "@/lib/banner/pen";
import { layoutFor, SCENES_BY_ID, type SceneDefinition } from "@/lib/banner/scenes";
import { glyphCells, type GlyphName } from "@/lib/pixel/glyphs";
import { AVATAR_HEIGHT, AVATAR_WIDTH } from "@/lib/pixel/avatar";
import { mirrorRows, type ColorRows } from "@/lib/pixel/picture";

/** One figure on the stage, in its own box. */
export type StageLayer = {
  shapes: PixelShapes;
  x: number;
  y: number;
  bob: boolean;
  delay: number;
};

export type StageDrawing = {
  width: number;
  height: number;
  background: PixelShapes;
  layers: StageLayer[];
};

/** The air kept between two figures and at each end of the stage. */
export const STAGE_AIR = 2;

/** The rows a stage is drawn on: room for a figure under a strip of sky and over a strip of ground. */
export const STAGE_ROWS = 28;

/**
 * Draws a stage. The figures stand side by side on the lip of the ground,
 * centered; with `facing`, the figures on the left are turned to face the
 * ones on the right. An emblem is drawn between the two middle figures.
 */
export function drawStage(options: {
  scene: BannerScene;
  /** Each figure's rows of colors, top row first. */
  figures: readonly ColorRows[];
  facing?: boolean;
  emblem?: GlyphName;
  width: number;
  height?: number;
}): StageDrawing {
  const scene: SceneDefinition | undefined = SCENES_BY_ID.get(options.scene);
  if (!scene) throw new Error(`Unknown banner scene: ${options.scene}`);
  const height = options.height ?? STAGE_ROWS;
  const layout = layoutFor(height);
  const background = new Pen(options.width, height);
  scene.draw(background, layout);

  const widths = options.figures.map((figure) => figure[0]?.length ?? AVATAR_WIDTH);
  const row = widths.reduce((sum, value) => sum + value, 0) + STAGE_AIR * (options.figures.length + 1);
  const width = Math.max(options.width, row);
  const start = Math.floor((width - row) / 2) + STAGE_AIR;

  const y = layout.frontStand - AVATAR_HEIGHT;
  let x = start;
  const layers: StageLayer[] = [];
  options.figures.forEach((figure, index) => {
    // A flat shadow under the figure's feet, a little narrower than the figure.
    background.rect(x + 3, layout.frontStand, (widths[index] ?? AVATAR_WIDTH) - 6, 1, scene.shade);
    const mirrored = options.facing === true && index < options.figures.length / 2;
    const body = new Pen(widths[index] ?? AVATAR_WIDTH, AVATAR_HEIGHT);
    body.paint(0, 0, mirrored ? mirrorRows(figure) : figure);
    layers.push({ shapes: body.shapes(), x, y, bob: true, delay: -((index * 0.37) % 1.8) });
    x += (widths[index] ?? AVATAR_WIDTH) + STAGE_AIR;
  });

  if (options.emblem && options.figures.length >= 2) {
    const middle = start + Math.floor(widths.length / 2) * (AVATAR_WIDTH + STAGE_AIR) - Math.ceil(STAGE_AIR / 2);
    for (const cell of glyphCells(options.emblem)) {
      background.rect(middle - 6 + cell.x, y + 9 + cell.y, cell.w, 1, cell.color);
    }
  }

  return { width, height, background: background.shapes(), layers };
}
