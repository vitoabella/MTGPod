/**
 * The two names an account chooses: a display name and a hashtag name. Together
 * they make the account's ID, shown as the visitor types, and the ID's title
 * form says how it will read on the player card. The rules live in
 * shared/account-name.ts, which the API uses too.
 */
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  DISPLAY_NAME_MAX,
  HASHTAG_MAX,
  accountIdFor,
  displayNameProblem,
  hashtagProblem,
  titleForAccount,
} from "@shared/account-name";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const HINT = "text-[13px] leading-snug text-ink-faint";

type CheckStatus = "idle" | "checking" | "free" | "taken";

type AccountIdFieldsProps = {
  /** Prefix for the field ids, so two forms on a page never collide. */
  idPrefix: string;
  displayName: string;
  hashtag: string;
  /** A problem the form found when it was sent, or the API named. */
  displayNameError?: string;
  hashtagError?: string;
  onDisplayNameChange: (value: string) => void;
  onHashtagChange: (value: string) => void;
  /** Ask the API whether the ID is free as the visitor types. */
  checkAvailability?: boolean;
  autoFocus?: boolean;
};

export function AccountIdFields({
  idPrefix,
  displayName,
  hashtag,
  displayNameError,
  hashtagError,
  onDisplayNameChange,
  onHashtagChange,
  checkAvailability = false,
  autoFocus = false,
}: AccountIdFieldsProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const nameInputId = `${idPrefix}-name`;
  const hashtagInputId = `${idPrefix}-hashtag`;

  const nameProblem = displayNameProblem(displayName);
  const tagProblem = hashtagProblem(hashtag);
  const valid = nameProblem === undefined && tagProblem === undefined;
  const accountId = accountIdFor(displayName, hashtag);
  const title = titleForAccount(displayName, hashtag);

  // A changed ID starts its question again; the answer for the old one is gone.
  useEffect(() => {
    setStatus(checkAvailability && valid ? "checking" : "idle");
  }, [displayName, hashtag, checkAvailability, valid]);

  useEffect(() => {
    if (!checkAvailability || !valid) return;

    const controller = new AbortController();
    setStatus("checking");
    const timer = window.setTimeout(() => {
      void api
        .checkAccountId(displayName.trim(), hashtag.trim(), controller.signal)
        .then((answer) => setStatus(answer.available ? "free" : "taken"))
        .catch(() => {
          if (!controller.signal.aborted) setStatus("idle");
        });
    }, 400);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [checkAvailability, valid, displayName, hashtag]);

  const taken = status === "taken";
  const shownHashtagError = hashtagError ?? (taken ? "That account ID is taken. Try another hashtag name." : undefined);
  const statusLine =
    !valid
      ? undefined
      : checkAvailability
        ? status === "checking"
          ? "Checking that account ID…"
          : status === "free"
            ? "That account ID is free."
            : undefined
        : undefined;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor={nameInputId} className={LABEL}>
          Display name
        </label>
        <input
          id={nameInputId}
          type="text"
          value={displayName}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="name"
          autoFocus={autoFocus}
          onChange={(event) => onDisplayNameChange(event.target.value)}
          aria-invalid={Boolean(displayNameError || (displayName.length > 0 && nameProblem))}
          aria-describedby={
            displayNameError || (displayName.length > 0 && nameProblem)
              ? `${nameInputId}-error`
              : `${idPrefix}-preview`
          }
          className={cn(FIELD, (displayNameError || (displayName.length > 0 && nameProblem)) && "border-destructive")}
        />
        {displayNameError || (displayName.length > 0 && nameProblem) ? (
          <p id={`${nameInputId}-error`} className={FIELD_ERROR}>
            {displayNameError ?? nameProblem}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor={hashtagInputId} className={LABEL}>
          Hashtag name
        </label>
        <input
          id={hashtagInputId}
          type="text"
          value={hashtag}
          maxLength={HASHTAG_MAX}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onHashtagChange(event.target.value)}
          aria-invalid={Boolean(shownHashtagError || (hashtag.length > 0 && tagProblem))}
          aria-describedby={
            shownHashtagError || (hashtag.length > 0 && tagProblem)
              ? `${hashtagInputId}-error`
              : `${idPrefix}-preview`
          }
          className={cn(
            FIELD,
            (shownHashtagError || (hashtag.length > 0 && tagProblem)) && "border-destructive",
          )}
        />
        {shownHashtagError || (hashtag.length > 0 && tagProblem) ? (
          <p id={`${hashtagInputId}-error`} className={FIELD_ERROR}>
            {shownHashtagError ?? tagProblem}
          </p>
        ) : (
          <p className={HINT}>1 to {HASHTAG_MAX} letters, digits, hyphens or underscores.</p>
        )}
      </div>

      <div id={`${idPrefix}-preview`} aria-live="polite" className="border-2 border-border p-3">
        {displayName.trim() && hashtag.trim() ? (
          <>
            <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">Your account ID</p>
            <p className="mt-1 break-all text-base font-bold tracking-wide text-foreground">{accountId}</p>
            <p className="mt-1 text-[15px] leading-snug text-ink-soft">
              On your player card this reads <span className="text-foreground">“{title}”</span>.
            </p>
          </>
        ) : (
          <p className="text-[15px] leading-snug text-ink-soft">
            A display name and a hashtag name make your account ID, like Vito#the_Powerful.
          </p>
        )}
        {statusLine ? <p className="mt-2 text-[13px] leading-snug text-ink-faint">{statusLine}</p> : null}
      </div>
    </div>
  );
}
