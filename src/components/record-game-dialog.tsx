import { useEffect, useRef, useState, type FormEvent } from "react";

import { ManaPips } from "@/components/mana-pips";
import { Button } from "@/components/ui/button";
import { FLAVOR_TAGS, type FlavorTag, type Game, type Player, type Season } from "@/lib/pod";

type RecordGameDialogProps = {
  open: boolean;
  season: Season;
  players: readonly Player[];
  onClose: () => void;
  onSave: (game: Game) => void;
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function RecordGameDialog({ open, season, players, onClose, onSave }: RecordGameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      formRef.current?.reset();
      setError(null);
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const closeOnEscape = (event: Event) => {
      event.preventDefault();
      onClose();
    };

    dialog.addEventListener("cancel", closeOnEscape);
    return () => dialog.removeEventListener("cancel", closeOnEscape);
  }, [onClose]);

  const today = new Date().toISOString().slice(0, 10);
  const defaultDate = today >= season.startsOn && today <= season.endsOn ? today : season.endsOn;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const winnerId = String(data.get("winner") ?? "");

    if (!winnerId) {
      setError("Pick who won the game.");
      return;
    }

    const tableIds = data
      .getAll("table")
      .map(String)
      .filter((playerId) => playerId !== winnerId);

    if (tableIds.length === 0) {
      setError("Pick at least one other player at the table.");
      return;
    }

    const date = String(data.get("date") ?? "");

    if (!date) {
      setError("Pick the date the game was played.");
      return;
    }

    if (date < season.startsOn || date > season.endsOn) {
      setError(`That date is outside Season ${season.number}. It runs ${season.range}.`);
      return;
    }

    const flavor = data.getAll("flavor").filter((value): value is FlavorTag => FLAVOR_TAGS.includes(value as FlavorTag));

    onSave({
      id: crypto.randomUUID(),
      seasonId: season.id,
      date,
      winnerId,
      tableIds: [winnerId, ...tableIds],
      flavor,
      seen: false,
    });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="record-heading"
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto border-2 border-foreground bg-card p-0 text-card-foreground"
    >
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-5 p-5 md:p-6">
        <div>
          <h2 id="record-heading" className="font-display text-3xl leading-none">
            Record a game
          </h2>
          <p className="mt-1.5 text-[15px] text-ink-soft">
            Season {season.number} · {season.range}. This is sample data; nothing is saved yet.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="game-date" className={LABEL}>
            Date played
          </label>
          <input
            id="game-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            min={season.startsOn}
            max={season.endsOn}
            className="h-10 w-full border-2 border-border bg-background px-2 text-base text-foreground focus-visible:border-foreground"
          />
        </div>

        <fieldset className="space-y-2">
          <legend className={LABEL}>Who won</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {players.map((player) => (
              <label
                key={player.id}
                className="flex cursor-pointer items-center gap-2 border-2 border-border px-3 py-2 has-[:checked]:border-gold has-[:checked]:bg-gold/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
              >
                <input type="radio" name="winner" value={player.id} className="sr-only" />
                <span className="text-base font-bold uppercase">{player.name}</span>
                <ManaPips colors={player.colors} className="ml-auto" />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className={LABEL}>At the table</legend>
          <p className="text-[15px] text-ink-soft">Everyone who played. The winner counts too.</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            {players.map((player) => (
              <label key={player.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-base">
                <input type="checkbox" name="table" value={player.id} className="pixel-check" />
                {player.name}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className={LABEL}>Flavor</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {FLAVOR_TAGS.map((tag) => (
              <label key={tag} className="flex min-h-9 cursor-pointer items-center gap-2 text-base">
                <input type="checkbox" name="flavor" value={tag} className="pixel-check" />
                {tag}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="border-2 border-destructive px-3 py-2 text-[15px] text-destructive">
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-3 border-t-2 border-border bg-card px-5 pt-4 pb-5 md:-mx-6 md:-mb-6 md:px-6 md:pb-6">
          <Button type="button" variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="pixel" size="lg" className="h-11 px-4 md:h-10">
            Save game
          </Button>
        </div>
      </form>
    </dialog>
  );
}
