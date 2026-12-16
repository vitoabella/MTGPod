import { useEffect, useRef, useState, type FormEvent } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { Button } from "@/components/ui/button";
import { isApiRequestError, messageForError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { LIMITS, type CommanderCard, type PlayerInput, type PlayerResponse } from "@shared/api";

type AddPlayerDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreate: (input: PlayerInput) => Promise<PlayerResponse>;
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

/** Adds one name to the roster, with an optional usual commander. */
export function AddPlayerDialog({ open, onClose, onCreate }: AddPlayerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [commander, setCommander] = useState<CommanderCard | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; commanderCardId?: string; form?: string }>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName("");
      setCommander(null);
      setSearching(false);
      setSaving(false);
      setErrors({});
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const cancel = (event: Event) => {
      event.preventDefault();
      if (!saving) onClose();
    };
    dialog.addEventListener("cancel", cancel);
    return () => dialog.removeEventListener("cancel", cancel);
  }, [onClose, saving]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const trimmed = name.trim();
    const found: typeof errors = {};
    if (!trimmed) found.name = "Give the player a name.";
    else if (trimmed.length > LIMITS.playerName) found.name = `Keep the name to ${LIMITS.playerName} characters.`;

    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await onCreate({ name: trimmed, commanderCardId: commander?.id ?? null });
    } catch (error) {
      const fields = isApiRequestError(error) ? error.fields : {};
      setErrors({
        name: fields.name,
        commanderCardId: fields.commanderCardId,
        form: Object.keys(fields).length > 0 ? "That player could not be added. Check the name." : messageForError(error),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-player-heading"
      onClick={(event) => {
        if (event.target === dialogRef.current && !saving) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto border-2 border-foreground bg-card p-0 text-card-foreground"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5 p-4 md:p-6">
        <div>
          <h2 id="add-player-heading" className="font-display text-3xl leading-none">
            Add a player
          </h2>
          <p className="mt-1.5 text-[15px] text-ink-soft">A name on the roster. No account, no email.</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="player-name" className={LABEL}>
            Name
          </label>
          <input
            id="player-name"
            type="text"
            value={name}
            maxLength={LIMITS.playerName}
            autoFocus
            onChange={(event) => {
              setName(event.target.value);
              setErrors((current) => ({ ...current, name: undefined, form: undefined }));
            }}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "player-name-error" : undefined}
            className={cn(FIELD, errors.name && "border-destructive")}
          />
          {errors.name ? (
            <p id="player-name-error" className={FIELD_ERROR}>
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <p className={LABEL}>Usual commander (optional)</p>
          {commander ? (
            <div className="flex flex-wrap items-center gap-2 border-2 border-border px-3 py-2">
              <CommanderLabel
                card={commander}
                size={28}
                showManaCost
                className="min-w-0"
                nameClassName="text-base"
              />
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={() => setSearching((current) => !current)}
                  className="min-h-10 border-2 border-ink-soft px-2 text-[13px] font-bold uppercase tracking-[0.06em] hover:border-foreground"
                >
                  {searching ? "Close search" : "Change"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCommander(null);
                    setSearching(false);
                  }}
                  className="min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="pixel-outline"
              size="lg"
              className="h-11 px-3 md:h-10"
              aria-expanded={searching}
              onClick={() => setSearching((current) => !current)}
            >
              {searching ? "Close commander search" : "Find a commander"}
            </Button>
          )}
          {searching ? (
            <CommanderSearch
              id="add-player-commander"
              label={commander ? "Replace the usual commander" : "Search for the usual commander"}
              autoFocus
              onSelect={(card) => {
                setCommander(card);
                setSearching(false);
                setErrors((current) => ({ ...current, commanderCardId: undefined, form: undefined }));
              }}
              hint="Optional. Pick the commander this player usually brings."
            />
          ) : null}
          {errors.commanderCardId ? <p className={FIELD_ERROR}>{errors.commanderCardId}</p> : null}
        </div>

        {errors.form ? (
          <p role="alert" className={FIELD_ERROR}>
            {errors.form}
          </p>
        ) : null}

        <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-3 border-t-2 border-border bg-card px-4 pb-4 pt-4 md:-mx-6 md:px-6 md:pb-6">
          <Button
            type="button"
            variant="pixel-outline"
            size="lg"
            className="h-11 px-4 md:h-10"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10" disabled={saving}>
            {saving ? "Adding…" : "Add player"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
