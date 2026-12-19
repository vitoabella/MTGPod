import { useMemo } from "react";

import type { BannerScene } from "@shared/api";

import { BANNER_MIN_COLUMNS, drawPodBanner } from "@/lib/banner/banner-scene";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { cn } from "@/lib/utils";

/** Cells merged into runs, drawn as one path per color. */
function Shapes({ shapes }: { shapes: ReturnType<typeof drawPodBanner>["background"] }) {
  return shapes.map(({ color, rects }) => {
    const d = rects.map((rect) => `M${rect.x} ${rect.y}h${rect.w}v${rect.h}h${-rect.w}z`).join("");
    return <path key={color} fill={color} d={d} />;
  });
}

/**
 * The pixels a cell takes for a strip of a scene, so the strip keeps whole
 * pixels and stays a modest height: 4 from 1000px, 3 from 640px, and 2 below.
 */
export function stripScale(width: number): number {
  if (width >= 1000) return 4;
  if (width >= 640) return 3;
  return 2;
}

/**
 * A corner of a scene with nobody standing in it, as a strip across the top
 * of a page. It is drawn as wide as its box at a whole number of pixels a
 * cell, and never at a fraction, like every scene the app draws.
 */
export function SeasonStrip({ scene, className }: { scene: BannerScene; className?: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const scale = stripScale(width);
  const columns = Math.max(BANNER_MIN_COLUMNS, Math.ceil(Math.max(width, 1) / scale));
  const drawing = useMemo(() => drawPodBanner({ scene, figures: [], width: columns }), [scene, columns]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-season-strip={scene}
      className={cn("relative w-full overflow-hidden border-b-2 border-ink", className)}
      style={{ height: drawing.height * scale }}
    >
      <svg
        viewBox={`0 0 ${drawing.width} ${drawing.height}`}
        width={drawing.width * scale}
        height={drawing.height * scale}
        shapeRendering="crispEdges"
        focusable="false"
        className="absolute left-0 top-0 block max-w-none"
      >
        <Shapes shapes={drawing.background} />
      </svg>
    </div>
  );
}
