import { PixelRows } from "@/components/pixel-picture";
import { CardChoice } from "@/components/card-parts/card-choice";
import { avatarPortraitColors } from "@/lib/pixel/avatar";
import { hairChoices, type CharacterParts } from "@/lib/player-card-parts";
import { useSite } from "@/lib/site";
import type { CardHair, PodAccent } from "@shared/api";

type HairPickerProps = {
  /** The character the choices are shown with: only the hair changes from one to the next. */
  character: CharacterParts;
  accent: PodAccent;
  onChange: (hair: CardHair) => void;
};

/** The hair a character can wear, each drawn on the head and shoulders of the card's current body and skin. */
export function HairPicker({ character, accent, onChange }: HairPickerProps) {
  const { site } = useSite();
  const choices = hairChoices(site.options, character.hair);
  return (
    <div className="grid grid-cols-3 gap-2 lg:grid-cols-6" role="group" aria-label="Hair">
      {choices.map((choice) => (
        <CardChoice
          key={choice.value}
          pressed={character.hair === choice.value}
          onClick={() => onChange(choice.value)}
          label={choice.label}
        >
          <PixelRows
            rows={avatarPortraitColors({ ...character, hair: choice.value }, accent)}
            cacheKey={`${character.body}:${choice.value}:${character.skin}:${accent}`}
            cell={3}
          />
        </CardChoice>
      ))}
    </div>
  );
}
