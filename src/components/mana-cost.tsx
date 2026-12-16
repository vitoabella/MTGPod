import { ManaIcon } from "@/components/icons/mana-icon";
import { manaCostLabel, readManaCost } from "@/lib/mana";
import { cn } from "@/lib/utils";

type ManaCostProps = {
  cost: string | null;
  size?: number;
  className?: string;
};

/**
 * A mana cost as real symbols, with generic numbers and unusual symbols left as
 * plain text at the same size. The whole group carries one readable label.
 */
export function ManaCost({ cost, size = 16, className }: ManaCostProps) {
  const parts = readManaCost(cost);
  if (parts.length === 0) return null;

  return (
    <span
      role="img"
      aria-label={`Mana cost ${manaCostLabel(cost)}`}
      className={cn("inline-flex flex-wrap items-center gap-0.5 align-middle", className)}
    >
      <span aria-hidden="true" className="contents">
        {parts.map((part, index) =>
          part.kind === "symbol" ? (
            <ManaIcon key={`${part.text}-${index}`} color={part.color} size={size} />
          ) : (
            <span
              key={`${part.text}-${index}`}
              className="inline-flex items-center justify-center font-bold leading-none text-ink-soft"
              style={{
                height: size,
                minWidth: Math.max(size * 0.55, part.text.length * size * 0.4),
                fontSize: Math.max(11, Math.round(size * 0.75)),
              }}
            >
              {part.text}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
