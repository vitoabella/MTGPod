import type { CommanderCard } from "@shared/api";

import { SPRITE_GRID, spriteForCard, type SpriteTint } from "@/lib/sprites/commander-sprite";
import { cn } from "@/lib/utils";

/** The body is painted first, then its darker underside and its brighter features. */
const TINTS: readonly SpriteTint[] = ["trim", "shade", "body", "accent"];

/**
 * A commander's own pixel creature, drawn from a hash of the card's id and name
 * and painted from its color identity. It idles with a one-cell bob and a blink
 * on CSS steps, so every frame stays on the pixel grid; with `animate` false it
 * stands still, and the system's reduced-motion setting also stops it.
 */
export function CommanderSprite({
  card,
  size = 32,
  animate = true,
  className,
}: {
  /** The commander. Without a card, an empty placeholder is drawn. */
  card: CommanderCard | null;
  size?: number;
  /** False shows the sprite standing still, for reduced motion. */
  animate?: boolean;
  className?: string;
}) {
  const shell = cn("inline-block shrink-0 align-middle leading-none", className);
  const box = { width: size, height: size };

  if (!card) {
    return (
      <span aria-hidden="true" className={shell} style={box}>
        <svg
          viewBox={`0 0 ${SPRITE_GRID} ${SPRITE_GRID}`}
          width={size}
          height={size}
          aria-hidden="true"
          focusable="false"
          shapeRendering="crispEdges"
          style={{ display: "block", imageRendering: "pixelated" }}
        >
          <rect
            x={1.5}
            y={1.5}
            width={SPRITE_GRID - 3}
            height={SPRITE_GRID - 3}
            fill="none"
            strokeWidth={1}
            style={{ stroke: "var(--border)" }}
          />
          <rect x={7} y={7} width={2} height={2} style={{ fill: "var(--cell)" }} />
        </svg>
      </span>
    );
  }

  const spec = spriteForCard(card);
  const eyes = spec.cells.filter((cell) => cell.tint === "eye");

  return (
    <span role="img" aria-label={`Sprite of ${card.name}`} className={shell} style={box}>
      <svg
        viewBox={`0 0 ${SPRITE_GRID} ${SPRITE_GRID}`}
        width={size}
        height={size}
        aria-hidden="true"
        focusable="false"
        shapeRendering="crispEdges"
        style={{ display: "block", imageRendering: "pixelated" }}
      >
        <g className={animate ? "commander-bob" : undefined}>
          {TINTS.map((tint) => {
            const cells = spec.cells.filter((cell) => cell.tint === tint);
            if (cells.length === 0) return null;
            return (
              <g key={tint} fill={spec.palette[tint]}>
                {cells.map((cell) => (
                  <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={1} height={1} />
                ))}
              </g>
            );
          })}
          <g fill={spec.palette.eye} className={animate ? "commander-blink" : undefined}>
            {eyes.map((cell) => (
              <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={1} height={1} />
            ))}
          </g>
        </g>
      </svg>
    </span>
  );
}
