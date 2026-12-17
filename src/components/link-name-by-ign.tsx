/**
 * Linking a roster name to an account by the account's IGN: the alternative to
 * a personal link, for a name the owner knows the handle of. It does what a
 * personal link does when it is used, so it belongs in the "Claimed names"
 * rows of the pod settings, under a name nobody has claimed yet.
 */
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playTap } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { PlayerSummary } from "@shared/api";
import { IGN_MAX, ignProblem } from "@shared/ign";

const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10 sm:w-56";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const LABEL = "mb-1 block text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type LinkNameByIgnProps = {
  slug: string;
  /** The roster name to claim. The row is only shown while nobody has claimed it. */
  player: PlayerSummary;
  ownerKey: string | null;
  /** The claimed name, as the API answered, so the page can show it at once. */
  onLinked: (player: PlayerSummary) => void;
};

export function LinkNameByIgn({ slug, player, ownerKey, onLinked }: LinkNameByIgnProps) {
  const [ign, setIgn] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const problem = ignProblem(ign);
    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const response = await api.linkPlayerByIgn(slug, player.id, ign.trim(), ownerKey);
      onLinked(response.player);
      setIgn("");
      playTap();
    } catch (caught) {
      setError(
        isApiRequestError(caught) && caught.fields.ign ? caught.fields.ign : messageForError(caught),
      );
    } finally {
      setBusy(false);
    }
  }

  const inputId = `link-ign-${player.id}`;

  return (
    <form onSubmit={link} noValidate className="mt-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor={inputId} className={LABEL}>
            Link by IGN
          </label>
          <input
            id={inputId}
            type="text"
            value={ign}
            maxLength={IGN_MAX}
            autoComplete="off"
            spellCheck={false}
            placeholder="The account's IGN"
            onChange={(event) => {
              setIgn(event.target.value);
              setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : `${inputId}-hint`}
            className={cn(FIELD, error && "border-destructive")}
          />
        </div>
        <Button type="submit" variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" disabled={busy}>
          {busy ? "Linking." : "Link name"}
        </Button>
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {error}
        </p>
      ) : (
        <p id={`${inputId}-hint`} className="mt-1 text-[13px] leading-snug text-ink-faint">
          The account joins the pod as a member, exactly as a personal link would make it.
        </p>
      )}
    </form>
  );
}
