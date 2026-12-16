import { CommanderName } from "@/components/commander-hover-card";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { cn } from "@/lib/utils";
import type { CommanderCard } from "@shared/api";

type CommanderLabelProps = {
  card: CommanderCard | null;
  /**
   * The edge of the pixel sprite, in pixels. The sprites are switched off, so
   * this no longer changes anything; it stays so every call keeps working.
   */
  size?: number;
  /** Show the card's color identity as mana symbols before its name. */
  showPips?: boolean;
  /** Show the card's mana cost under its name. */
  showManaCost?: boolean;
  emptyLabel?: string;
  className?: string;
  nameClassName?: string;
  /** False kept the sprite still. The sprites are switched off, so it changes nothing. */
  animate?: boolean;
};

/**
 * A commander wherever its card is known: its name, which opens the card on
 * hover or on keyboard focus and leads to its page on scryfall.com when pressed,
 * and, where the page asks, its pips and mana cost.
 */
export function CommanderLabel({
  card,
  showPips = false,
  showManaCost = false,
  emptyLabel = "No commander yet",
  className,
  nameClassName,
}: CommanderLabelProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <span className="min-w-0">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {showPips && card ? <ManaPips colors={card.colorIdentity} /> : null}
          {card ? (
            <CommanderName card={card} nameClassName={nameClassName} />
          ) : (
            <span className={cn("min-w-0 break-words", nameClassName)}>{emptyLabel}</span>
          )}
        </span>
        {showManaCost && card?.manaCost ? <ManaCost cost={card.manaCost} size={14} className="mt-0.5" /> : null}
      </span>
    </span>
  );
}
