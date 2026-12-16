import { useEffect, useId, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** A small square confirmation for a change that cannot be undone. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Keep it",
  busyLabel = "Working…",
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Each dialog names its own heading, so two confirmations on one page
  // (such as removing a player and forgetting the owner key) keep their names.
  const headingId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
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
          {title}
        </h2>
        <div className="space-y-2 text-base text-ink-soft">{children}</div>
        {error ? (
          <p role="alert" className="border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" onClick={onConfirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
