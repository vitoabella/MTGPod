import { trophyById } from "@shared/trophies";

import { badgeFor } from "@/lib/awards/badges";
import { cn } from "@/lib/utils";

/**
 * A trophy's badge: pixel art in inline SVG, one 16 by 16 plate built from runs
 * of colored cells. The step colors the frame and fills its marks; a locked
 * trophy is a closed square with no motif and no points shown.
 */
export function TrophyBadge({
  trophyId,
  tier,
  size = 32,
  locked = false,
  className,
}: {
  trophyId: string;
  /** The step to show, counting the lowest step as 0. */
  tier: number;
  /** Width and height in pixels. */
  size?: number;
  /** A locked trophy shows only a closed square. */
  locked?: boolean;
  className?: string;
}) {
  const trophy = trophyById(trophyId);
  const drawing = badgeFor(trophyId, tier, locked);
  const label = locked
    ? "Locked trophy"
    : (trophy?.name ?? trophyId.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase()));

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={cn("inline-block shrink-0", className)}
    >
      {drawing.cells.map((cell, index) => (
        <rect
          key={`${cell.x}-${cell.y}-${index}`}
          x={cell.x}
          y={cell.y}
          width={cell.w}
          height={1}
          fill={cell.color}
        />
      ))}
    </svg>
  );
}
