/**
 * The IGN field, shared by sign-up and by the form an account made before IGNS
 * existed is asked to fill in. It checks the rules as the visitor types, asks
 * the account table whether the handle is still free, and says plainly which
 * it is. The rules themselves live in shared/ign.ts, which the API uses too.
 */
import { useEffect, useState } from "react";

import { checkIgn } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { IGN_MAX, IGN_MIN, ignProblem } from "@shared/ign";

const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const HINT = "text-[13px] leading-snug text-ink-faint";

const RULES = `${IGN_MIN} to ${IGN_MAX} letters, digits, hyphens or underscores.`;

type CheckStatus = "idle" | "checking" | "free" | "taken";

type IgnFieldProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** A problem the form found when it was sent, such as one the account table named. */
  error?: string;
  autoFocus?: boolean;
};

export function IgnField({ id, value, onChange, error, autoFocus }: IgnFieldProps) {
  const [status, setStatus] = useState<CheckStatus>("idle");
  const problem = ignProblem(value);
  // While the visitor is still typing, only a mistake they can see is called
  // out; "at least 3 characters" waits until the form is sent.
  const liveProblem =
    value.length > 0 && problem !== undefined && value.trim().length >= IGN_MIN ? problem : undefined;
  const taken = status === "taken" && problem === undefined;
  const shown = error ?? (taken ? "That IGN is taken. Try another." : liveProblem);

  useEffect(() => {
    if (problem !== undefined) {
      setStatus("idle");
      return;
    }

    let cancelled = false;
    setStatus("checking");
    const timer = window.setTimeout(() => {
      void checkIgn(value.trim()).then((answer) => {
        if (cancelled) return;
        setStatus(answer === "free" ? "free" : answer === "taken" ? "taken" : "idle");
      });
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, problem]);

  const hint =
    problem === undefined && status === "checking"
      ? "Checking that IGN…"
      : problem === undefined && status === "free"
        ? "That IGN is free."
        : `Short for in-game name. ${RULES}`;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
        IGN
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={IGN_MAX}
        autoComplete="username"
        spellCheck={false}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(shown)}
        aria-describedby={shown ? `${id}-error` : `${id}-hint`}
        className={cn(FIELD, shown && "border-destructive")}
      />
      {shown ? (
        <p id={`${id}-error`} className={FIELD_ERROR}>
          {shown}
        </p>
      ) : null}
      <p id={`${id}-hint`} className={HINT}>
        {hint}
      </p>
    </div>
  );
}
