import { useEffect, useState, type FormEvent } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { AccentPicker } from "@/components/pod-skin-picker";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import {
  hasPlayerPageErrors,
  mapPlayerPageErrors,
  playerPageChanged,
  playerPageFromPlayer,
  playerPageRequest,
  validatePlayerPage,
  type PlayerPageErrors,
  type PlayerPageValues,
} from "@/lib/player-page-view";
import { cn } from "@/lib/utils";
import { LIMITS, type PlayerSummary, type PodAccent } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

type PlayerPageEditorProps = {
  slug: string;
  player: PlayerSummary;
  podAccent: PodAccent;
  ownerKey: string | null;
  onSaved: (player: PlayerSummary) => void;
};

/** The "Edit this page" form: a line, an accent and a pinned commander. */
export function PlayerPageEditor({ slug, player, podAccent, ownerKey, onSaved }: PlayerPageEditorProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<PlayerPageValues>(() => playerPageFromPlayer(player));
  const [errors, setErrors] = useState<PlayerPageErrors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setValues(playerPageFromPlayer(player));
  }, [player]);

  const changed = playerPageChanged(values, player);

  function patch(next: Partial<PlayerPageValues>) {
    setValues((current) => ({ ...current, ...next }));
    setSaved(false);
    setErrors((current) => ({ ...current, tagline: undefined, accent: undefined, pinnedCommanderCardId: undefined, form: undefined }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !changed) return;

    const found = validatePlayerPage(values);
    if (hasPlayerPageErrors(found)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const response = await api.updatePlayerPage(slug, player.id, playerPageRequest(values), ownerKey);
      onSaved(response.player);
      setValues(playerPageFromPlayer(response.player));
      setSaved(true);
    } catch (error) {
      if (isApiRequestError(error) && Object.keys(error.fields).length > 0) {
        setErrors(mapPlayerPageErrors(error.fields));
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="player-page-editor-heading" className="mt-6 border-2 border-border p-3 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="player-page-editor-heading" className={LABEL}>
            This player&rsquo;s page
          </h2>
          <p className="mt-1 text-[15px] leading-snug text-ink-soft">
            A line, an accent and the commander shown first.
          </p>
        </div>
        <Button
          type="button"
          variant="pixel-outline"
          size="lg"
          className="h-11 px-3 md:h-10"
          aria-expanded={open}
          onClick={() => {
            setOpen((current) => !current);
            setSaved(false);
          }}
        >
          {open ? "Close the form" : "Edit this page"}
        </Button>
      </div>

      {open ? (
        <form onSubmit={save} noValidate className="mt-4 space-y-5">
          <div className="space-y-2">
            <label htmlFor="player-page-tagline" className={LABEL}>
              A line for the page <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
            </label>
            <input
              id="player-page-tagline"
              type="text"
              value={values.tagline}
              maxLength={LIMITS.playerTagline}
              onChange={(event) => patch({ tagline: event.target.value })}
              aria-invalid={Boolean(errors.tagline)}
              aria-describedby={errors.tagline ? "player-page-tagline-error" : undefined}
              className={cn(FIELD, errors.tagline && "border-destructive")}
              placeholder="A motto, a running joke, a short line"
            />
            {errors.tagline ? (
              <p id="player-page-tagline-error" className={FIELD_ERROR}>
                {errors.tagline}
              </p>
            ) : null}
          </div>

          <AccentPicker
            idPrefix="player-accent"
            value={values.accent}
            podAccent={podAccent}
            allowInherit
            onChange={(accent) => patch({ accent })}
          />

          <div className="space-y-2 border-t-2 border-border pt-4">
            <p className={LABEL}>Pinned commander</p>
            {values.pinnedCommander ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-border p-2">
                <CommanderLabel
                  card={values.pinnedCommander}
                  size={30}
                  showPips
                  showManaCost
                  className="min-w-0"
                  nameClassName="text-ink-soft"
                />
                <button
                  type="button"
                  onClick={() => patch({ pinnedCommander: null })}
                  className="min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground"
                >
                  Clear pin
                </button>
              </div>
            ) : (
              <p className="text-[15px] text-ink-soft">No commander pinned. The usual one shows first.</p>
            )}
            <CommanderSearch
              id="player-pinned-commander"
              label="Pin a commander"
              onSelect={(card) => patch({ pinnedCommander: card })}
              hint="The search uses Scryfall. A pinned commander stays at the top of the commanders list."
            />
            {errors.pinnedCommanderCardId ? <p className={FIELD_ERROR}>{errors.pinnedCommanderCardId}</p> : null}
          </div>

          {errors.accent ? <p className={FIELD_ERROR}>{errors.accent}</p> : null}
          {errors.form ? (
            <p role="alert" className={FIELD_ERROR}>
              {errors.form}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-border pt-4">
            <p role="status" className="mr-auto text-[13px] text-ink-faint">
              {saved ? "This page is saved." : changed ? "Unsaved changes." : "Everything here is saved."}
            </p>
            <Button type="submit" variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" disabled={saving || !changed}>
              {saving ? "Saving…" : "Save page"}
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
