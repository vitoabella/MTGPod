import { useMemo } from "react";

import { PixelPicture } from "@/components/pixel-picture";
import { glyphCells, stampInks, type GlyphName } from "@/lib/pixel/glyphs";
import { GLYPH_CELLS, PIXEL } from "@/lib/pixel/scale";
import { cn } from "@/lib/utils";

type GlyphProps = {
  /** What the glyph shows: one of its own motifs, or a trophy's id. */
  name: GlyphName;
  /** Draw the whole motif in one ink, the way a set symbol is stamped on a card. */
  stamp?: string;
  cell?: number;
  className?: string;
};

/**
 * A glyph: a 12 by 12 pixel motif, drawn at the pixel (2 CSS px a cell) with
 * no plate around it. A glyph always sits beside the words it stands for, so
 * it is hidden from screen readers and the words carry the meaning.
 */
export function Glyph({ name, stamp, cell = PIXEL, className }: GlyphProps) {
  const runs = useMemo(() => glyphCells(name, stamp ? stampInks(stamp) : undefined), [name, stamp]);

  // One path per color keeps the drawing small.
  const byColor = new Map<string, string>();
  for (const run of runs) {
    byColor.set(run.color, (byColor.get(run.color) ?? "") + `M${run.x} ${run.y}h${run.w}v1h${-run.w}z`);
  }

  return (
    <PixelPicture columns={GLYPH_CELLS} rows={GLYPH_CELLS} cell={cell} className={cn("shrink-0", className)}>
      {[...byColor].map(([color, d]) => (
        <path key={color} fill={color} d={d} />
      ))}
    </PixelPicture>
  );
}
