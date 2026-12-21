import { useMemo } from "react";

import { PixelPicture } from "@/components/pixel-picture";
import type { BadgeInks } from "@/lib/awards/badges";
import { pathOfRects } from "@/lib/pixel/picture";
import { profileArtCells, type ProfileArtSpec } from "@/lib/pixel/profile-art";
import { PIXEL } from "@/lib/pixel/scale";
import { cn } from "@/lib/utils";

type ProfileArtProps = {
  spec: ProfileArtSpec;
  /** The inks to draw with, when a piece is recolored: a medal in metal rather than gold. */
  inks?: BadgeInks;
  /** CSS pixels per cell. A whole number, and usually the pixel itself or twice it. */
  cell?: number;
  /** What the picture is called. Without it the picture is decoration and is hidden from screen readers. */
  label?: string;
  className?: string;
};

/**
 * One of the pixel pictures My profile draws (see `src/lib/pixel/profile-art`):
 * the cup, a medal or the back of an empty deck slot. It is drawn
 * like every glyph, at a whole number of pixels a cell, in the Cabinet 64.
 */
export function ProfileArt({ spec, inks, cell = PIXEL, label, className }: ProfileArtProps) {
  const columns = spec.motif[0]?.length ?? 0;
  const rows = spec.motif.length;

  // One path per color keeps the drawing small.
  const paths = useMemo(() => {
    const byColor = new Map<string, { x: number; y: number; w: number; h: number }[]>();
    for (const run of profileArtCells(spec, inks)) {
      const rects = byColor.get(run.color) ?? [];
      rects.push({ x: run.x, y: run.y, w: run.w, h: 1 });
      byColor.set(run.color, rects);
    }
    return [...byColor].map(([color, rects]) => ({ color, d: pathOfRects(rects) }));
  }, [spec, inks]);

  return (
    <PixelPicture columns={columns} rows={rows} cell={cell} label={label} className={cn("shrink-0", className)}>
      {paths.map((path) => (
        <path key={path.color} fill={path.color} d={path.d} />
      ))}
    </PixelPicture>
  );
}
