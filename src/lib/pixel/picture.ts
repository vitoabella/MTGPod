/**
 * Turning rows of colors into the runs a pixel picture is drawn with.
 *
 * Neighbors of one color are merged into horizontal runs, grouped by color, so
 * a whole picture costs one path per color rather than one shape per cell.
 */

import { Pen, type PixelShapes } from "@/lib/banner/pen";

/** Rows of colors, top row first; an empty color leaves the cell open. */
export type ColorRows = readonly (readonly string[])[];

/** The runs of a picture given as rows of colors. */
export function shapesOfRows(rows: ColorRows): PixelShapes {
  const pen = new Pen(rows[0]?.length ?? 0, rows.length);
  pen.paint(0, 0, rows);
  return pen.shapes();
}

/** The same rows with every row reversed: a figure facing the other way. */
export function mirrorRows<T>(rows: readonly (readonly T[])[]): T[][] {
  return rows.map((row) => [...row].reverse());
}

/** One path for one color: every run as a closed step. */
export function pathOfRects(rects: ReadonlyArray<{ x: number; y: number; w: number; h: number }>): string {
  return rects.map((rect) => `M${rect.x} ${rect.y}h${rect.w}v${rect.h}h${-rect.w}z`).join("");
}
