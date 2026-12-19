import { BANNER_SCENES, type BannerScene } from "@shared/api";

import { BANNER_CHOICE, BANNER_CHOICE_NAME, BANNER_LABEL } from "@/components/banner-choices";
import { SceneThumbnail } from "@/components/pod-banner";
import { SCENES_BY_ID } from "@/lib/banner/scenes";
import { ACCENT_BORDER, ACCENT_TEXT } from "@/lib/pod-skin";
import { offeredChoices, useSite } from "@/lib/site";
import { cn } from "@/lib/utils";

type PodBannerScenePickerProps = {
  /** The id the control that opens this picker points at. */
  id: string;
  scene: BannerScene;
  /** True while a choice is being saved, so a second one cannot be sent. */
  disabled?: boolean;
  onChoose: (scene: BannerScene) => void;
};

/** The scenes a pod's banner can be set in. A choice is saved as soon as it is made. */
export function PodBannerScenePicker({ id, scene, disabled = false, onChoose }: PodBannerScenePickerProps) {
  const { site } = useSite();
  // Only the places the site offers are shown, with the one the banner is already set in.
  const scenes = offeredChoices(BANNER_SCENES, site.options.places, scene);
  return (
    <fieldset id={id} disabled={disabled} className="disabled:opacity-70">
      <legend className={BANNER_LABEL}>Scene</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {scenes.map((choice) => {
          const selected = scene === choice;
          return (
            <button
              key={choice}
              id={`${id}-${choice}`}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (scene !== choice) onChoose(choice);
              }}
              className={cn(BANNER_CHOICE, selected && ACCENT_BORDER)}
            >
              <SceneThumbnail scene={choice} />
              <span className={cn(BANNER_CHOICE_NAME, selected ? ACCENT_TEXT : "text-ink-soft")}>
                {SCENES_BY_ID.get(choice)?.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] leading-snug text-ink-faint">
        Everyone in the pod stands in this scene. Any member of the pod can change it.
      </p>
    </fieldset>
  );
}
