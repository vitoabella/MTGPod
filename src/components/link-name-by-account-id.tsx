/**
 * Linking a roster name to an account by the account's ID: the alternative to
 * a personal link, for a name the owner knows the ID of. It does what a
 * personal link does when it is used, so it belongs in the "Claimed names"
 * rows of the pod settings, under a name nobody has claimed yet.
 */
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playTap } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { PlayerSummary } from "@shared/api";
import { DISPLAY_NAME_MAX, HASHTAG_MAX, accountIdForStorage, typedAccountIdProblem } from "@shared/account-name";

const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10 sm:w-64";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const LABEL = "mb-1 block text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type LinkNameByAccountIdProps = {
  podName: string;
  /** The roster name to claim. The row is only shown while nobody has claimed it. */
  player: PlayerSummary;
  ownerKey: string | null;
  /** The claimed name, as the API answered, so the page can show it at once. */
  onLinked: (player: PlayerSummary) => void;
};

export function LinkNameByAccountId({ podName, player, ownerKey, onLinked }: LinkNameByAccountIdProps) {
  const [accountId, setAccountId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    // The ID may be typed as it is shown, with a space in the hashtag name.
    const problem = typedAccountIdProblem(accountId);
    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const response = await api.linkPlayerByAccountId(
        podName,
        player.id,
        accountIdForStorage(accountId) ?? accountId.trim(),
        ownerKey,
      );
      onLinked(response.player);
      setAccountId("");
      playTap();
    } catch (caught) {
      setError(
        isApiRequestError(caught) && caught.fields.accountId
          ? caught.fields.accountId
          : messageForError(caught),
      );
    } finally {
      setBusy(false);
    }
  }

  const inputId = `link-account-id-${player.id}`;

  return (
    <form onSubmit={link} noValidate className="mt-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor={inputId} className={LABEL}>
            Link by account ID
          </label>
          <input
            id={inputId}
            type="text"
            value={accountId}
            maxLength={DISPLAY_NAME_MAX + 1 + HASHTAG_MAX}
            autoComplete="off"
            spellCheck={false}
            placeholder="Vito#the Powerful"
            onChange={(event) => {
              setAccountId(event.target.value);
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
          The account ID is the display name, a # and the hashtag name. The account joins the pod as a member,
          exactly as a personal link would make it.
        </p>
      )}
    </form>
  );
}
