import { PixelRows } from "@/components/pixel-picture";
import { CardChoice } from "@/components/card-parts/card-choice";
import { drawCardArt, rowsOf } from "@/lib/pixel/card-art";
import { PIXEL } from "@/lib/pixel/scale";
import { artChoices } from "@/lib/player-card-parts";
import { useSite } from "@/lib/site";
import type { CardArt } from "@shared/api";

type ArtPickerProps = {
  art: CardArt;
  onChange: (art: CardArt) => void;
};

/** The places a card's art can be set in, each drawn without its character. */
export function ArtPicker({ art, onChange }: ArtPickerProps) {
  const { site } = useSite();
  const choices = artChoices(site.options, art);
  return (
    <div className="grid grid-cols-3 gap-2 lg:grid-cols-4" role="group" aria-label="Art">
      {choices.map((choice) => (
        <CardChoice
          key={choice.value}
          pressed={art === choice.value}
          onClick={() => onChange(choice.value)}
          label={choice.label}
        >
          <PixelRows rows={rowsOf(drawCardArt(choice.value))} cacheKey={`art:${choice.value}`} cell={PIXEL} />
        </CardChoice>
      ))}
    </div>
  );
}
