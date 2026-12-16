import { setGlyph } from "@/lib/icons/set-symbol";
import { cn } from "@/lib/utils";

/**
 * A set symbol from the Keyrune font, in the plain rarity-independent shape.
 * It is a small quiet mark in the ink color, not a button. A code the font does
 * not know draws nothing at all, rather than a wrong symbol.
 */
export function SetIcon({
  setCode,
  label,
  size = 16,
  className,
}: {
  /** The set's code, for example "2x2". */
  setCode: string;
  /** The set's name, read out to screen readers. */
  label?: string | null;
  size?: number;
  className?: string;
}) {
  const glyph = setGlyph(setCode);
  if (!glyph) return null;

  const spoken = label?.trim() || null;

  return (
    <span
      role={spoken ? "img" : undefined}
      aria-label={spoken ? `Set: ${spoken}` : undefined}
      aria-hidden={spoken ? undefined : true}
      className={cn("mtg-set", className)}
      style={{ fontSize: size }}
    >
      {glyph}
    </span>
  );
}
