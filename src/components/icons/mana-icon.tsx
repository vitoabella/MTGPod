import {
  MANA_GLYPHS,
  MANA_GLYPH_SCALE,
  MANA_INKS,
  MANA_LABELS,
  isManaIconColor,
  type ManaIconColor,
} from "@/lib/icons/mana-glyphs";
import { cn } from "@/lib/utils";

export type { ManaIconColor };

/**
 * A mana symbol: the real glyph from the Mana font, drawn in that mana's own
 * color on the cabinet's dark ground. `size` is the square the symbol occupies
 * in the layout, in pixels, so it holds together from 12 to 32.
 */
export function ManaIcon({
  color,
  size = 16,
  className,
}: {
  color: ManaIconColor;
  size?: number;
  className?: string;
}) {
  const symbol = isManaIconColor(color) ? color : "C";

  return (
    <span
      role="img"
      aria-label={MANA_LABELS[symbol]}
      className={cn("mtg-mana shrink-0", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * MANA_GLYPH_SCALE,
        color: MANA_INKS[symbol],
      }}
    >
      {MANA_GLYPHS[symbol]}
    </span>
  );
}
