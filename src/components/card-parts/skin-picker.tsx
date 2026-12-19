import { CardChoice } from "@/components/card-parts/card-choice";
import { skinSwatch } from "@/lib/pixel/avatar";
import { skinChoices } from "@/lib/player-card-parts";
import { useSite } from "@/lib/site";
import type { CardSkin } from "@shared/api";

type SkinPickerProps = {
  skin: CardSkin;
  onChange: (skin: CardSkin) => void;
};

/**
 * The skin a character is painted in: four human tones and the colors of the
 * game's creatures. Each choice shows the skin and the darker ink it is
 * shaded with.
 */
export function SkinPicker({ skin, onChange }: SkinPickerProps) {
  const { site } = useSite();
  const choices = skinChoices(site.options, skin);
  return (
    <div className="grid grid-cols-5 gap-2" role="group" aria-label="Skin">
      {choices.map((choice) => {
        const swatch = skinSwatch(choice.value);
        return (
          <CardChoice
            key={choice.value}
            pressed={skin === choice.value}
            onClick={() => onChange(choice.value)}
            label={choice.label}
          >
            <span
              aria-hidden="true"
              className="mx-auto grid h-7 w-7 grid-cols-2 grid-rows-2 overflow-hidden border-2 border-(--pixel-ink)"
            >
              <span style={{ backgroundColor: swatch.skin }} />
              <span style={{ backgroundColor: swatch.skin }} />
              <span style={{ backgroundColor: swatch.skin }} />
              <span style={{ backgroundColor: swatch.shade }} />
            </span>
          </CardChoice>
        );
      })}
    </div>
  );
}
