/**
 * The stand-in for Google's window while Google sign-in is not connected.
 *
 * Google would ask who the visitor is and hand back their name. Here the
 * visitor types that name, and the app goes on the way it will once Google is
 * connected: the name becomes an account, which is then shown as a preview.
 * The dialog says plainly that it is a preview and that nothing is saved.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const HINT = "text-[13px] leading-snug text-ink-faint";

/** Longer than any name a person would be asked to type, and short of what a pod's name may take. */
const NAME_MAX = 80;

type GoogleSignInDialogProps = {
  open: boolean;
  /** True while the account is being made, so the dialog's actions wait. */
  busy?: boolean;
  onCancel: () => void;
  /** The name a Google account would give, trimmed. */
  onContinue: (fullName: string) => void;
};

export function GoogleSignInDialog({ open, busy = false, onCancel, onContinue }: GoogleSignInDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const headingId = useId();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // The name is the first thing to type, so it takes the focus each time the dialog opens.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const cancel = (event: Event) => {
      event.preventDefault();
      if (!busy) onCancel();
    };
    dialog.addEventListener("cancel", cancel);
    return () => dialog.removeEventListener("cancel", cancel);
  }, [onCancel, busy]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = fullName.trim();
    if (!name) {
      setError("Enter a name, like Ada Lovelace.");
      return;
    }
    setError("");
    onContinue(name);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) onCancel();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] border-2 border-foreground bg-card p-0 text-card-foreground"
    >
      <div className="space-y-4 p-5">
        <h2 id={headingId} className="font-display text-2xl leading-none md:text-3xl">
          Continue with Google
        </h2>
        <p className="text-base leading-relaxed text-ink-soft">
          Google sign-in is not connected yet. This is a preview: the account is made from a name you type, and
          nothing is saved.
        </p>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={inputId} className={LABEL}>
              Name
            </label>
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              value={fullName}
              maxLength={NAME_MAX}
              autoComplete="off"
              spellCheck={false}
              placeholder="Ada Lovelace"
              onChange={(event) => {
                setFullName(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : hintId}
              className={cn(FIELD, error && "border-destructive")}
            />
            {error ? (
              <p id={errorId} className={FIELD_ERROR}>
                {error}
              </p>
            ) : null}
            <p id={hintId} className={HINT}>
              The name a Google account would give you. Your last name becomes your display name, and your first
              name followed by a number becomes your hashtag name.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="pixel-outline"
              size="lg"
              className="h-11 px-4 md:h-10"
              onClick={onCancel}
              disabled={busy}
            >
              Back
            </Button>
            <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={busy}>
              {busy ? "Continuing…" : "Continue"}
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
