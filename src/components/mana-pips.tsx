import type { ManaColor } from "@shared/api";

import { MANA_COLOR_NAMES, MANA_GLYPHS, MANA_INKS } from "@/lib/icons/mana-glyphs";
import { cn } from "@/lib/utils";

type ManaPipsProps = {
  colors: readonly ManaColor[];
  className?: string;
};

/**
 * Color identity as the real mana symbols, the deck's facts given a shape.
 * The row keeps one spoken line; each symbol inside it is decoration.
 */
export function ManaPips({ colors, className }: ManaPipsProps) {
  if (colors.length === 0) {
    return <span aria-hidden="true" className={cn("inline-block", className)} />;
  }

  const shown = colors.filter((color, index) => colors.indexOf(color) === index);

  return (
    <span
      role="img"
      aria-label={`Color identity: ${shown.map((color) => MANA_COLOR_NAMES[color]).join(", ")}`}
      className={cn("inline-flex shrink-0 items-center gap-1", className)}
    >
      {shown.map((color) => (
        <span
          key={color}
          aria-hidden="true"
          data-mana={color}
          className="mtg-mana mtg-mana-pip"
          style={{ color: MANA_INKS[color] }}
        >
          {MANA_GLYPHS[color]}
        </span>
      ))}
    </span>
  );
}
