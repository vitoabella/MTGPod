import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { CharacterThumbnail, PlayerBanner, SceneThumbnail } from "@/components/player-banner";
import { BANNER_CHARACTERS, BANNER_SCENES, LIMITS, type BannerCharacter, type BannerScene, type CommanderCard, type PodAccent } from "@shared/api";

import { bannerFigures } from "@/lib/banner/banner-scene";
import { CHARACTERS_BY_ID } from "@/lib/banner/characters";
import { SCENES_BY_ID } from "@/lib/banner/scenes";
import type { PlayerPageValues } from "@/lib/player-page-view";
import { ACCENT_BORDER, ACCENT_TEXT } from "@/lib/pod-skin";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const CHOICE =
  "border-2 border-border p-2 text-left align-top transition-colors hover:border-foreground focus-visible:border-foreground";
const CHOICE_NAME = "mt-1 block text-[13px] font-bold uppercase tracking-[0.06em]";
const QUIET_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground disabled:opacity-50";

type BannerEditorProps = {
  idPrefix: string;
  values: PlayerPageValues;
  podAccent: PodAccent;
  /** The player's most-played commanders, who stand in the banner until the player chooses. */
  mostPlayed: readonly CommanderCard[];
  onScene: (scene: BannerScene | null) => void;
  onCharacter: (character: BannerCharacter | null) => void;
  onShowcase: (showcase: CommanderCard[]) => void;
};

/** The scene, the character and the showcase commanders of a player's banner, with a preview that follows every choice. */
export function BannerEditor({ idPrefix, values, podAccent, mostPlayed, onScene, onCharacter, onShowcase }: BannerEditorProps) {
  const reducedMotion = useReducedMotion();
  const accent = values.accent ?? podAccent;
  // What the banner would show if the scene followed the lead commander.
  const follow = bannerFigures({ scene: null, character: values.character, commanders: values.showcase }, mostPlayed);
  const followLabel =
    follow.scene === "void" ? "Blind Eternities until a commander leads" : `${SCENES_BY_ID.get(follow.scene)?.label} now`;

  function move(index: number, step: -1 | 1) {
    const next = [...values.showcase];
    const target = index + step;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onShowcase(next);
  }

  function add(card: CommanderCard) {
    if (values.showcase.length >= LIMITS.showcaseCommanders) return;
    if (values.showcase.some((chosen) => chosen.id === card.id)) return;
    onShowcase([...values.showcase, card]);
  }

  return (
    <div className="space-y-5 border-t-2 border-border pt-4">
      <div>
        <p className={LABEL}>Banner</p>
        <p className="mt-1 text-[15px] leading-snug text-ink-soft">
          The scene at the top of your page: where you stand, who you are, and the commanders beside you.
        </p>
      </div>

      <PlayerBanner
        banner={{ scene: values.scene, character: values.character, commanders: values.showcase }}
        accent={accent}
        mostPlayed={mostPlayed}
        animate={!reducedMotion}
        shape="strip"
        name="Preview"
        className="border-2 border-border"
      />

      <fieldset>
        <legend className={LABEL}>Scene</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            id={`${idPrefix}-scene-follow`}
            type="button"
            aria-pressed={values.scene === null}
            onClick={() => onScene(null)}
            className={cn(CHOICE, values.scene === null && ACCENT_BORDER)}
          >
            <SceneThumbnail scene={follow.scene} className="aspect-[4/3] w-full" />
            <span className={cn(CHOICE_NAME, values.scene === null ? ACCENT_TEXT : "text-ink-soft")}>
              Follow the lead commander
            </span>
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-faint">{followLabel}</span>
          </button>
          {BANNER_SCENES.map((scene) => (
            <button
              key={scene}
              id={`${idPrefix}-scene-${scene}`}
              type="button"
              aria-pressed={values.scene === scene}
              onClick={() => onScene(scene)}
              className={cn(CHOICE, values.scene === scene && ACCENT_BORDER)}
            >
              <SceneThumbnail scene={scene} className="aspect-[4/3] w-full" />
              <span className={cn(CHOICE_NAME, values.scene === scene ? ACCENT_TEXT : "text-ink-soft")}>
                {SCENES_BY_ID.get(scene)?.label}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-ink-faint">
          Without a choice, the scene follows the first color of the commander who leads your list.
        </p>
      </fieldset>

      <fieldset>
        <legend className={LABEL}>Character</legend>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
          <button
            id={`${idPrefix}-character-blank`}
            type="button"
            aria-pressed={values.character === null}
            onClick={() => onCharacter(null)}
            className={cn(CHOICE, values.character === null && ACCENT_BORDER)}
          >
            <CharacterThumbnail character={null} accent={accent} className="mx-auto h-20 w-auto" />
            <span className={cn(CHOICE_NAME, values.character === null ? ACCENT_TEXT : "text-ink-soft")}>Blank slate</span>
          </button>
          {BANNER_CHARACTERS.map((character) => (
            <button
              key={character}
              id={`${idPrefix}-character-${character}`}
              type="button"
              aria-pressed={values.character === character}
              onClick={() => onCharacter(character)}
              className={cn(CHOICE, values.character === character && ACCENT_BORDER)}
            >
              <CharacterThumbnail character={character} accent={accent} className="mx-auto h-20 w-auto" />
              <span className={cn(CHOICE_NAME, values.character === character ? ACCENT_TEXT : "text-ink-soft")}>
                {CHARACTERS_BY_ID.get(character)?.label}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-ink-faint">
          Your character&rsquo;s clothes take your accent. Until you choose, a shadow with a question mark stands in.
        </p>
      </fieldset>

      <fieldset>
        <legend className={LABEL}>Commanders in the banner</legend>
        <p className="mt-1 text-[15px] leading-snug text-ink-soft">
          Up to {LIMITS.showcaseCommanders}. They stand beside you and lead the commanders list on your page.{" "}
          {values.showcase.length === 0
            ? mostPlayed.length > 0
              ? "Until you choose, your most-played commanders stand here."
              : "Until you choose, the commanders you play most stand here."
            : null}
        </p>

        {values.showcase.length > 0 ? (
          <ol aria-label="Commanders in the banner, in order" className="mt-3 space-y-2">
            {values.showcase.map((card, index) => (
              <li key={card.id} className="flex flex-wrap items-center gap-2 border-2 border-border p-2">
                <span className="w-5 text-right font-display text-2xl leading-none text-ink-soft">{index + 1}</span>
                <CommanderLabel card={card} size={30} showPips className="min-w-0 flex-1" nameClassName="text-ink-soft" />
                <span className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className={QUIET_ACTION}
                    aria-label={`Move ${card.name} earlier`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    Earlier
                  </button>
                  <button
                    type="button"
                    className={QUIET_ACTION}
                    aria-label={`Move ${card.name} later`}
                    disabled={index === values.showcase.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    Later
                  </button>
                  <button
                    type="button"
                    className={QUIET_ACTION}
                    aria-label={`Remove ${card.name} from the banner`}
                    onClick={() => onShowcase(values.showcase.filter((chosen) => chosen.id !== card.id))}
                  >
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ol>
        ) : null}

        <div className="mt-3">
          <CommanderSearch
            id={`${idPrefix}-showcase-commander`}
            label={values.showcase.length >= LIMITS.showcaseCommanders ? "Three commanders chosen" : "Add a commander"}
            disabled={values.showcase.length >= LIMITS.showcaseCommanders}
            onSelect={add}
            hint={
              values.showcase.length >= LIMITS.showcaseCommanders
                ? "That is the limit. Remove one to add another."
                : "The search uses Scryfall."
            }
          />
        </div>
      </fieldset>
    </div>
  );
}
