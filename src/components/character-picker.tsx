import { BANNER_CHARACTERS, type BannerCharacter, type PodAccent } from "@shared/api";

import { BANNER_CHOICE, BANNER_CHOICE_NAME, BANNER_LABEL } from "@/components/banner-choices";
import { CharacterThumbnail } from "@/components/pod-banner";
import { CHARACTERS_BY_ID } from "@/lib/banner/characters";
import { ACCENT_BORDER, ACCENT_TEXT } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";

type CharacterPickerProps = {
  idPrefix: string;
  character: BannerCharacter | null;
  /** The accent the characters are previewed in. */
  accent: PodAccent;
  /** True while a choice is being saved, so a second one cannot be sent. */
  disabled?: boolean;
  onChoose: (character: BannerCharacter | null) => void;
};

/**
 * The characters an account may choose as its own, with the shadow offered
 * for an account that has chosen none. A choice is saved as soon as it is made.
 */
export function CharacterPicker({ idPrefix, character, accent, disabled = false, onChoose }: CharacterPickerProps) {
  return (
    <fieldset disabled={disabled} className="disabled:opacity-70">
      <legend className={BANNER_LABEL}>Character</legend>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
        <button
          id={`${idPrefix}-shadow`}
          type="button"
          aria-pressed={character === null}
          onClick={() => {
            if (character !== null) onChoose(null);
          }}
          className={cn(BANNER_CHOICE, character === null && ACCENT_BORDER)}
        >
          <CharacterThumbnail character={null} accent={accent} className="mx-auto h-20 w-auto" />
          <span className={cn(BANNER_CHOICE_NAME, character === null ? ACCENT_TEXT : "text-ink-soft")}>Shadow</span>
        </button>
        {BANNER_CHARACTERS.map((choice) => {
          const selected = character === choice;
          return (
            <button
              key={choice}
              id={`${idPrefix}-${choice}`}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (character !== choice) onChoose(choice);
              }}
              className={cn(BANNER_CHOICE, selected && ACCENT_BORDER)}
            >
              <CharacterThumbnail character={choice} accent={accent} className="mx-auto h-20 w-auto" />
              <span className={cn(BANNER_CHOICE_NAME, selected ? ACCENT_TEXT : "text-ink-soft")}>
                {CHARACTERS_BY_ID.get(choice)?.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        Until you choose, a shadow with a question mark stands in. Your character&rsquo;s clothes take the accent of
        your name in each pod.
      </p>
    </fieldset>
  );
}
