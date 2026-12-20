/**
 * The field a pod is named in, on the create page and on the pod's settings.
 * It is two boxes on one line: the pod's name, the `#` that joins it to its
 * ID, and the ID. A pod's name is `DisplayName#HashtagName` (shared/pod-name.ts,
 * which the API uses too), and the form keeps it as that one string; the field
 * splits it for the two boxes and joins it again on every change. A space
 * typed in either box is kept as an underscore, so the boxes show a kept name
 * with its underscores back as spaces.
 *
 * Nothing explains the rules on the page. A rule broken while typing, a name
 * another pod holds (asked as the visitor types) and the form's own refusal
 * are named under the boxes in the Error Ink box. The address the two halves
 * make sits behind the `#`, which opens it on hover, focus or a tap, and a
 * name that is free prints a small Free tag in the same place.
 */
import { useEffect, useRef, useState } from "react";

import { Hint } from "@/components/hint";
import { api } from "@/lib/api";
import { podPath } from "@/lib/pod-view";
import { cn } from "@/lib/utils";
import {
  podNameFromHalves,
  podNameHalves,
  podNamePartProblem,
  normalizePodName,
} from "@shared/pod-name";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full min-w-0 border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const TAG =
  "inline-flex items-center border-2 border-border px-1.5 py-0.5 text-[13px] font-bold uppercase leading-none tracking-[0.08em] text-ink-soft";
/** The name, the # and the ID: three columns, so each label stands over its own box. */
const LINE = "grid grid-cols-[minmax(0,1fr)_auto_7rem] items-center gap-x-2 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto_9rem]";

type CheckStatus = "idle" | "checking" | "free" | "taken";

type PodNameFieldProps = {
  /** The field's id, so its boxes and messages can point at it. */
  id: string;
  /** The name as it is kept: `DisplayName#HashtagName`, with the spaces of either half already underscores. */
  value: string;
  onChange: (value: string) => void;
  /** A problem the form found when it was sent, or the API named. */
  error?: string;
  /** The pod's name as it stands, on the settings page: a pod may keep its own name, which is never asked about. */
  currentName?: string | null;
  autoFocus?: boolean;
};

export function PodNameField({ id, value, onChange, error, currentName = null, autoFocus = false }: PodNameFieldProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const nameInputId = `${id}-name`;
  const idInputId = `${id}-id`;
  const errorId = `${id}-error`;

  /**
   * What the two boxes hold, as it was typed. A space just typed still stands
   * here, at the end of a half too, while the name the form keeps already has
   * it as an underscore, or does not have it yet: the form's name is trimmed
   * at both ends of each half. Keeping the typed text apart is what lets a
   * space be typed at all.
   */
  const [typed, setTyped] = useState(() => podNameHalves(value));
  const emitted = useRef(value);
  if (value !== emitted.current) {
    // The form changed the name somewhere else, such as after a save: the boxes follow it.
    setTyped(podNameHalves(value));
    emitted.current = value;
  }
  const halves = typed;

  /** Keeps the typed half and hands the form the name it makes. */
  function typeHalf(part: "name" | "id", text: string) {
    const next = { ...typed, [part]: text };
    setTyped(next);
    emitted.current = podNameFromHalves(next.name, next.id);
    onChange(emitted.current);
  }
  const nameTyped = halves.name.trim() !== "";
  const idTyped = halves.id.trim() !== "";
  const nameProblem = podNamePartProblem(halves.name, "name");
  const idProblem = podNamePartProblem(halves.id, "id");
  const valid = nameTyped && idTyped && nameProblem === undefined && idProblem === undefined;
  const kept = valid ? podNameFromHalves(halves.name, halves.id) : null;
  const unchanged = kept !== null && currentName !== null && normalizePodName(kept) === normalizePodName(currentName);
  const address = kept ? podPath(kept) : null;

  // A changed name starts its question again; the answer for the old one is gone.
  useEffect(() => {
    setStatus(valid && !unchanged ? "checking" : "idle");
  }, [value, valid, unchanged]);

  useEffect(() => {
    if (!valid || unchanged || kept === null) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api
        .checkPodName(kept, controller.signal)
        .then((answer) => setStatus(answer.available ? "free" : "taken"))
        .catch(() => {
          // A check that could not be answered says nothing; the save itself still refuses a taken name.
          if (!controller.signal.aborted) setStatus("idle");
        });
    }, 400);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [valid, unchanged, kept]);

  // The form's own answer wins over the field's. A rule is named as soon as it is broken; an empty half waits to be asked for.
  const taken = status === "taken";
  const shownError =
    error ??
    (taken ? "That pod name is already taken. Try another." : undefined) ??
    (nameTyped ? nameProblem : undefined) ??
    (idTyped ? idProblem : undefined);
  const nameInvalid = Boolean(error) || taken || (nameTyped && nameProblem !== undefined);
  const idInvalid = Boolean(error) || taken || (idTyped && idProblem !== undefined);
  const free = valid && !unchanged && status === "free" && !shownError;

  return (
    <div className="space-y-2">
      <div className={LINE}>
        <label htmlFor={nameInputId} className={LABEL}>
          Pod name
        </label>
        {/* The # has no label of its own: it stands between the two, and opens the address they make. */}
        <span aria-hidden="true" />
        <label htmlFor={idInputId} className={LABEL}>
          Pod ID
        </label>

        <input
          id={nameInputId}
          type="text"
          value={halves.name}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus={autoFocus}
          placeholder="True Magic International"
          onChange={(event) => typeHalf("name", event.target.value)}
          aria-invalid={nameInvalid}
          aria-describedby={shownError ? errorId : undefined}
          className={cn(FIELD, "col-start-1 row-start-2", nameInvalid && "border-destructive")}
        />
        <Hint
          label="Your pod's address"
          className="col-start-2 row-start-2 justify-self-center"
          // The card hangs from the #'s right edge and grows left, so it stays inside a phone's window.
          cardClassName="left-auto right-0 max-w-[16rem]"
          content={
            address ? (
              <>
                Your pod will live at <span className="break-all text-foreground">{address}</span>. No two pods share
                a name and an ID.
              </>
            ) : (
              <>
                The pod&rsquo;s address is its name, a <span className="text-foreground">#</span> and a short ID, such
                as <span className="text-foreground">#TMI</span>. No two pods share both.
              </>
            )
          }
        >
          <span aria-hidden="true" className="font-display text-3xl leading-none text-ink-soft">
            #
          </span>
          <span className="sr-only">Your pod&rsquo;s address</span>
        </Hint>
        <input
          id={idInputId}
          type="text"
          value={halves.id}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="TMI"
          onChange={(event) => typeHalf("id", event.target.value)}
          aria-invalid={idInvalid}
          aria-describedby={shownError ? errorId : undefined}
          className={cn(FIELD, "col-start-3 row-start-2", idInvalid && "border-destructive")}
        />
      </div>

      {shownError ? (
        <p id={errorId} role="alert" className={FIELD_ERROR}>
          {shownError}
        </p>
      ) : free ? (
        <p aria-live="polite">
          <span aria-hidden="true" className={TAG}>
            Free
          </span>
          <span className="sr-only">That pod name is free.</span>
        </p>
      ) : null}
    </div>
  );
}
