import { useMemo, type ReactNode } from "react";

import { pathOfRects, shapesOfRows, type ColorRows } from "@/lib/pixel/picture";
import { PIXEL } from "@/lib/pixel/scale";
import { cn } from "@/lib/utils";

type PictureProps = {
  /** The picture's cells across and down, which set its viewBox. */
  columns: number;
  rows: number;
  /** CSS pixels per cell. A whole number, so no cell is ever a fraction of a pixel. */
  cell?: number;
  className?: string;
  /** What the picture is called. Without it the picture is decoration and is hidden from screen readers. */
  label?: string;
  children: ReactNode;
};

/**
 * A pixel picture in inline SVG. It is always drawn at a whole number of
 * pixels a cell, with crisp edges, so its cells stay square and line up with
 * every other picture on the page.
 */
export function PixelPicture({ columns, rows, cell = PIXEL, className, label, children }: PictureProps) {
  const picture = (
    <svg
      viewBox={`0 0 ${columns} ${rows}`}
      width={columns * cell}
      height={rows * cell}
      shapeRendering="crispEdges"
      focusable="false"
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      className={cn("block shrink-0", className)}
    >
      {children}
    </svg>
  );
  if (!label) return picture;
  return (
    <span role="img" aria-label={label} className="inline-flex shrink-0">
      {picture}
    </span>
  );
}

/** One path per color, drawn from runs of cells. */
export function PixelShapes({ shapes }: { shapes: ReturnType<typeof shapesOfRows> }) {
  return shapes.map(({ color, rects }) => <path key={color} fill={color} d={pathOfRects(rects)} />);
}

type PixelRowsProps = {
  /** Rows of colors, top row first. */
  rows: ColorRows;
  cell?: number;
  className?: string;
  label?: string;
  /** What the rows depend on, so a picture is not merged again on every render. */
  cacheKey: string;
};

/** A pixel picture given as rows of colors, merged into runs before it is drawn. */
export function PixelRows({ rows, cell, className, label, cacheKey }: PixelRowsProps) {
  // The key names everything the rows hold; the rows themselves are a new array each time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shapes = useMemo(() => shapesOfRows(rows), [cacheKey]);
  return (
    <PixelPicture columns={rows[0]?.length ?? 0} rows={rows.length} cell={cell} className={className} label={label}>
      <PixelShapes shapes={shapes} />
    </PixelPicture>
  );
}
