/**
 * The two names an account chooses: a display name and a hashtag name. They
 * stand on one line with the `#` that joins them, so the line itself is the
 * account's ID, and only the first name has a label of its own: the line is
 * called Username. Once both names follow their rules, a quiet line under it
 * can say how the ID will read on the player card and, when asked, whether it
 * is free.
 *
 * A hashtag name is typed and shown with spaces; the underscore it is kept
 * with never appears here. The rules live in shared/account-name.ts, which the
 * API uses too.
 */
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  DISPLAY_NAME_MAX,
  HASHTAG_MAX,
  displayNameProblem,
  hashtagForDisplay,
  hashtagForStorage,
  titleForAccount,
  typedHashtagProblem,
} from "@shared/account-name";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full min-w-0 border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const HINT = "text-[13px] leading-snug text-ink-faint";
/** Two fields and the # between them, each field's message under its own field. */
const LINE = "grid grid-cols-[minmax(0,3fr)_auto_minmax(0,2fr)] items-center gap-x-2 gap-y-2";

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
  /** Show how the ID reads on the player card. Off where the card itself stands beside the fields. */
  titlePreview?: boolean;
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
  titlePreview = true,
  autoFocus = false,
}: AccountIdFieldsProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const nameInputId = `${idPrefix}-name`;
  const hashtagInputId = `${idPrefix}-hashtag`;

  const nameProblem = displayNameProblem(displayName);
  const tagProblem = typedHashtagProblem(hashtag);
  const valid = nameProblem === undefined && tagProblem === undefined;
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
        .checkAccountId(displayName.trim(), hashtagForStorage(hashtag), controller.signal)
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
  const nameMessage = displayNameError ?? (displayName.length > 0 ? nameProblem : undefined);
  const hashtagMessage =
    hashtagError ??
    (taken ? "That account ID is taken. Try another hashtag name." : undefined) ??
    (hashtag.length > 0 ? tagProblem : undefined);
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
  const previewId = `${idPrefix}-preview`;
  // The line under the fields is described only while it says something.
  const previewShown = valid && (titlePreview || statusLine !== undefined);
  const describedBy = (message: string | undefined, own: string) =>
    message ? `${own}-error` : previewShown ? previewId : undefined;

  return (
    <fieldset className="min-w-0 space-y-2">
      {/* A legend places its own margins unreliably, so the label's air comes from a span inside it. */}
      <legend className="w-full p-0">
        <span className={cn(LABEL, "block pb-2")}>Username</span>
      </legend>
      <div className={LINE}>
        <input
          id={nameInputId}
          type="text"
          aria-label="Display name"
          placeholder="Krenko"
          value={displayName}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="name"
          autoFocus={autoFocus}
          onChange={(event) => onDisplayNameChange(event.target.value)}
          aria-invalid={Boolean(nameMessage)}
          aria-describedby={describedBy(nameMessage, nameInputId)}
          className={cn(FIELD, nameMessage && "border-destructive")}
        />
        <span aria-hidden="true" className="text-2xl font-bold leading-none text-ink-soft">
          #
        </span>
        <input
          id={hashtagInputId}
          type="text"
          aria-label="Hashtag name"
          placeholder="Mob Boss"
          value={hashtag}
          maxLength={HASHTAG_MAX}
          autoComplete="off"
          spellCheck={false}
          // An underscore typed here is the space it will be shown as, so the field always shows the name as it reads.
          onChange={(event) => onHashtagChange(hashtagForDisplay(event.target.value))}
          aria-invalid={Boolean(hashtagMessage)}
          aria-describedby={describedBy(hashtagMessage, hashtagInputId)}
          className={cn(FIELD, hashtagMessage && "border-destructive")}
        />
        {nameMessage ? (
          <p id={`${nameInputId}-error`} className={cn(FIELD_ERROR, "col-start-1 row-start-2")}>
            {nameMessage}
          </p>
        ) : null}
        {hashtagMessage ? (
          <p id={`${hashtagInputId}-error`} className={cn(FIELD_ERROR, "col-start-3 row-start-2")}>
            {hashtagMessage}
          </p>
        ) : null}
      </div>

      {previewShown ? (
        <div id={previewId} aria-live="polite" className="border-2 border-border p-3">
          {titlePreview ? (
            <p className="text-[15px] leading-snug text-ink-soft">
              On your player card this reads <span className="text-foreground">“{title}”</span>.
            </p>
          ) : null}
          {statusLine ? <p className={cn(HINT, titlePreview && "mt-1")}>{statusLine}</p> : null}
        </div>
      ) : null}
    </fieldset>
  );
}
