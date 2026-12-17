/**
 * The pixel: how big one cell of pixel art is on the screen.
 *
 * The owner asked for pixel art without mixels and with a fixed pixel size.
 * So every badge, portrait, glyph and frame is drawn at `PIXEL` CSS pixels a
 * cell, and nothing is ever shown at a fraction of that. A scene (the banner
 * and the most-paired stage) is shown at a whole number of pixels a cell, the
 * largest that lets whole cells fill its box, so a scene's grid still lines up
 * with the sprites that stand in it.
 */

/** CSS pixels per cell for badges, portraits, glyphs and frames. */
export const PIXEL = 2;

/** The scale a standing pair and a narrow scene are drawn at: two pixels a cell. */
export const STAGE_SCALE = 4;

/** The scales a cover tries, widest pixel first. Odd scales are kept for narrow boxes. */
export const COVER_SCALES = [8, 6, 5, 4, 3, 2] as const;

/** A trophy badge: a 16 by 16 plate. */
export const BADGE_CELLS = 16;
export const BADGE_SIZE = BADGE_CELLS * PIXEL;

/** A player's portrait: 16 by 16 cells. */
export const PORTRAIT_CELLS = 16;
export const PORTRAIT_SIZE = PORTRAIT_CELLS * PIXEL;

/** A glyph: a 12 by 12 motif, drawn without a plate. */
export const GLYPH_CELLS = 12;
export const GLYPH_SIZE = GLYPH_CELLS * PIXEL;

/** The pixel size of a picture drawn on `cells` cells at `scale` pixels a cell. */
export function pixelSize(cells: number, scale = PIXEL): number {
  if (!Number.isInteger(scale) || scale < 1) {
    throw new Error(`A pixel scale must be a whole number of pixels, not ${scale}.`);
  }
  return cells * scale;
}

/**
 * The whole columns a scene of `width` pixels has at `scale` pixels a cell.
 * The few pixels left over are fewer than one cell and are split evenly at
 * the two edges.
 */
export function sceneColumns(width: number, scale: number): number {
  return Math.max(1, Math.floor(width / scale));
}
