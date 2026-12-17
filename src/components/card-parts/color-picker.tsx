import { ManaDisc } from "@/components/player-card";
import { CARD_COLOR_CHOICES } from "@/lib/player-card-parts";
import { orderedColors } from "@/lib/player-card-view";
import type { ManaColor } from "@shared/api";

type ColorPickerProps = {
  /** The colors the card already holds, in the order of a cost. */
  colors: readonly ManaColor[];
  /** Receives a function that works out the new colors from the ones held at that moment. */
  onChange: (update: (held: readonly ManaColor[]) => ManaColor[]) => void;
};

/**
 * The mana colors of the card's cost, in the order of a cost. Each is a
 * switch: pressing a color adds it, and pressing one the card already holds
 * takes it away. A card may hold none, and is colorless then.
 */
export function ColorPicker({ colors, onChange }: ColorPickerProps) {
  function toggle(color: ManaColor) {
    onChange((held) => orderedColors(held.includes(color) ? held.filter((value) => value !== color) : [...held, color]));
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Mana colors">
      {CARD_COLOR_CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={colors.includes(choice.value)}
          onClick={() => toggle(choice.value)}
          className="inline-flex items-center gap-1.5 border-2 border-border bg-card px-2 py-1.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft transition-colors hover:border-foreground focus-visible:border-foreground aria-pressed:border-[var(--pod-accent)] aria-pressed:text-[var(--pod-accent)]"
        >
          <ManaDisc color={choice.value} />
          {choice.label}
        </button>
      ))}
    </div>
  );
}
