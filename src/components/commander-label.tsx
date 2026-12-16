import { CommanderSprite } from "@/components/commander-sprite";
import { SetIcon } from "@/components/icons/set-icon";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import type { CommanderCard } from "@shared/api";

type CommanderLabelProps = {
  card: CommanderCard | null;
  /** Sprite edge in pixels. */
  size?: number;
  /** Show the card's color identity as mana symbols before its name. */
  showPips?: boolean;
  /** Show the card's mana cost under its name. */
  showManaCost?: boolean;
  emptyLabel?: string;
  className?: string;
  nameClassName?: string;
  /** False keeps the sprite still, for a long list whose rows never move until opened. */
  animate?: boolean;
};

/**
 * A commander wherever its card is known: its sprite, its name, its set symbol
 * and, where the page asks, its pips and mana cost. The set symbol is named for
 * screen readers, so a color-blind visitor still hears which set it came from.
 */
export function CommanderLabel({
  card,
  size = 28,
  showPips = false,
  showManaCost = false,
  emptyLabel = "No commander yet",
  className,
  nameClassName,
  animate = true,
}: CommanderLabelProps) {
  const reducedMotion = useReducedMotion();

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      {card ? (
        <CommanderSprite card={card} size={size} animate={animate && !reducedMotion} className="shrink-0" />
      ) : null}
      <span className="min-w-0">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {showPips && card ? <ManaPips colors={card.colorIdentity} /> : null}
          <span className={cn("min-w-0 break-words", nameClassName)}>{card?.name ?? emptyLabel}</span>
          {card?.setCode ? (
            <SetIcon
              setCode={card.setCode}
              label={card.setName ?? card.setCode}
              size={14}
              className="shrink-0 text-ink-faint"
            />
          ) : null}
        </span>
        {showManaCost && card?.manaCost ? <ManaCost cost={card.manaCost} size={14} className="mt-0.5" /> : null}
      </span>
    </span>
  );
}
