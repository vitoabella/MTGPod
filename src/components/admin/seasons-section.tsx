/**
 * The seasons of the Admin page. A season keeps its place on the fixed
 * calendar; what the administrator decides is its number and its look, one
 * color scheme and one scene, which dress the front door and the board of
 * pods while that season runs. The page offers the seasons around the one running
 * now, and any other season that is already set up.
 */
import { useState } from "react";

import { SceneThumbnail } from "@/components/pod-banner";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";
import { nextSeasonNumber, seasonsAround } from "@/lib/season-look";
import { rememberSite, useSite } from "@/lib/site";
import { playSaveChime } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { BANNER_SCENES, POD_ACCENTS, type BannerScene, type PodAccent, type SeasonLook } from "@shared/api";
import { SCENES_BY_ID } from "@/lib/banner/scenes";
import { seasonByIdOrNull } from "@/lib/season-view";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const PANEL = "border-2 border-border p-3";
const SWATCH = "flex min-h-11 cursor-pointer items-center gap-2 border-2 border-border px-2 md:min-h-10";
const CHOICE = "flex cursor-pointer flex-col items-start gap-1 border-2 border-border p-2 text-left";

/** A season's row: its number, its look, and the way to save or remove its setup. */
function SeasonRow({
  id,
  look,
  suggested,
  running,
  onSaved,
  onRemoved,
}: {
  id: string;
  look: SeasonLook | null;
  /** The number offered for a season that has none yet. */
  suggested: number;
  running: boolean;
  onSaved: (look: SeasonLook) => void;
  onRemoved: () => void;
}) {
  const season = seasonByIdOrNull(id);
  const [number, setNumber] = useState(String(look?.number ?? suggested));
  const [accent, setAccent] = useState<PodAccent>(look?.accent ?? "gold");
  const [scene, setScene] = useState<BannerScene>(look?.scene ?? "void");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!season) return null;

  const parsed = Number(number);
  const numberProblem =
    Number.isInteger(parsed) && parsed >= 1 && parsed <= 9999 ? "" : "Use a whole number from 1 to 9999.";
  const unchanged = look !== null && look.number === parsed && look.accent === accent && look.scene === scene;

  async function save() {
    if (busy || numberProblem) return;

    setBusy(true);
    setError("");
    try {
      const answer = await api.setSeason(id, { number: parsed, accent, scene });
      if (!answer.season) throw new Error("The season was not saved.");
      playSaveChime();
      onSaved(answer.season);
    } catch (caught) {
      if (isApiRequestError(caught)) {
        setError(caught.fields.number ?? caught.fields.season ?? caught.message);
      } else {
        setError(messageForError(caught));
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;

    setBusy(true);
    setError("");
    try {
      await api.setSeason(id, null);
      playSaveChime();
      onRemoved();
    } catch (caught) {
      setError(messageForError(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-display text-2xl leading-none md:text-3xl">{season.label}</h3>
        <p className="text-[13px] leading-snug text-ink-soft">
          {running ? "Running now" : look ? `Season ${look.number}` : "Not set up"}
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div>
          <label htmlFor={`admin-season-number-${id}`} className={LABEL}>
            Number
          </label>
          <input
            id={`admin-season-number-${id}`}
            type="number"
            inputMode="numeric"
            min={1}
            max={9999}
            value={number}
            aria-invalid={Boolean(error)}
            onChange={(event) => {
              setNumber(event.target.value);
              setError("");
            }}
            className={cn(FIELD, numberProblem && "border-destructive")}
          />
        </div>
        <div className="min-w-0 space-y-4">
          <fieldset>
            <legend className={LABEL}>Color scheme</legend>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Color scheme">
              {POD_ACCENTS.map((choice) => (
                <label key={choice} className={cn(SWATCH, accent === choice && "border-gold bg-gold/10")}>
                  <input
                    type="radio"
                    name={`admin-season-accent-${id}`}
                    value={choice}
                    checked={accent === choice}
                    onChange={() => setAccent(choice)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="block size-5 border-2 border-border"
                    style={{ backgroundColor: ACCENT_APPEARANCE[choice].color }}
                  />
                  <span className="text-[13px] font-bold uppercase tracking-[0.06em]">{ACCENT_APPEARANCE[choice].label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={LABEL}>Scene</legend>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7" role="group" aria-label="Scene">
              {BANNER_SCENES.map((choice) => (
                <label key={choice} className={cn(CHOICE, scene === choice && "border-gold bg-gold/10")}>
                  <input
                    type="radio"
                    name={`admin-season-scene-${id}`}
                    value={choice}
                    checked={scene === choice}
                    onChange={() => setScene(choice)}
                    className="sr-only"
                  />
                  <SceneThumbnail scene={choice} />
                  <span className="text-[13px] leading-tight">{SCENES_BY_ID.get(choice)?.label ?? choice}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      {error ? (
        <p role="alert" className={`${FIELD_ERROR} mt-3`}>
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          variant="pixel"
          size="lg"
          className="h-11 px-4 md:h-10"
          disabled={busy || unchanged || Boolean(numberProblem)}
          onClick={() => void save()}
        >
          {busy ? "Saving…" : "Save"}
        </Button>
        {look ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" disabled={busy} onClick={() => void remove()}>
            Remove this season&rsquo;s setup
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function SeasonsSection() {
  const { site } = useSite();
  const now = new Date();
  const running = seasonsAround(now, 0, 0)[0]?.id ?? "";
  // The seasons around the one running now, and any other that is already set up.
  const ids = [...new Set([...seasonsAround(now).map((season) => season.id), ...site.seasons.map((season) => season.id)])].sort();
  const suggested = nextSeasonNumber(site.seasons);

  function saved(look: SeasonLook) {
    const others = site.seasons.filter((kept) => kept.id !== look.id);
    rememberSite({ ...site, seasons: [...others, look].sort((first, second) => first.id.localeCompare(second.id)) });
  }

  function removed(id: string) {
    rememberSite({ ...site, seasons: site.seasons.filter((kept) => kept.id !== id) });
  }

  return (
    <section aria-labelledby="admin-seasons-heading" className="mt-10 border-t-2 border-border pt-8">
      <SectionHeading id="admin-seasons-heading">Seasons</SectionHeading>
      <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-soft">
        Seasons keep the fixed calendar: January to April, May to August, and September to December. Give a season a
        number, and it is named by that number in the season switchers and the countdown. Give it a look, one color
        scheme and one scene, and the front door and {PODS_BOARD_NAME} wear it while that season runs. The next free
        number is {suggested}.
      </p>
      <div className="mt-5 space-y-5">
        {ids.map((id) => (
          <SeasonRow
            key={id}
            id={id}
            look={site.seasons.find((season) => season.id === id) ?? null}
            suggested={suggested}
            running={id === running}
            onSaved={saved}
            onRemoved={() => removed(id)}
          />
        ))}
      </div>
    </section>
  );
}
