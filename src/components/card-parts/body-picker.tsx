import { AvatarThumbnail } from "@/components/pod-banner";
import { CardChoice } from "@/components/card-parts/card-choice";
import { BODY_CHOICES, type CharacterParts } from "@/lib/player-card-parts";
import type { CardBody, PodAccent } from "@shared/api";

type BodyPickerProps = {
  /** The character the choices are shown with: only the body changes from one to the next. */
  character: CharacterParts;
  accent: PodAccent;
  onChange: (body: CardBody) => void;
};

/** The builds a character can stand on, each drawn with the card's current hair and skin. */
export function BodyPicker({ character, accent, onChange }: BodyPickerProps) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Body">
      {BODY_CHOICES.map((choice) => (
        <CardChoice
          key={choice.value}
          pressed={character.body === choice.value}
          onClick={() => onChange(choice.value)}
          label={choice.label}
        >
          <AvatarThumbnail parts={{ ...character, body: choice.value }} accent={accent} scale={4} />
        </CardChoice>
      ))}
    </div>
  );
}
