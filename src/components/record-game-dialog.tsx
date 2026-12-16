import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { ManaPips } from "@/components/mana-pips";
import { Button } from "@/components/ui/button";
import { isApiRequestError, messageForError } from "@/lib/api";
import { BRACKETS, bracketName } from "@/lib/brackets";
import {
  addSeat,
  blankGameForm,
  formToSaveGame,
  gameToForm,
  hasErrors,
  mapApiFieldErrors,
  setSeatCommander,
  validateGameForm,
  type GameFormErrors,
  type GameFormValues,
} from "@/lib/game-form";
import { colorsForPlayer, oneSidednessLabel, todayIso } from "@/lib/pod-view";
import { openGameSaveDraft, type GameSaveDraft } from "@/lib/idempotency";
import { seasonIdForDate, seasonLabel } from "@/lib/season-view";
import { cn } from "@/lib/utils";
import {
  FLAVOR_TAGS,
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  type FlavorTag,
  type GameRecord,
  type PlayerSummary,
  type SaveGameRequest,
  type SaveGameResponse,
} from "@shared/api";

type RecordGameDialogProps = {
  open: boolean;
  players: readonly PlayerSummary[];
  /** The game being changed, or null when recording a new one. */
  game?: GameRecord | null;
  onClose: () => void;
  onSave: (body: SaveGameRequest, draft: GameSaveDraft) => Promise<SaveGameResponse>;
  /** A fixed "today" for tests and for a page left open past midnight. */
  today?: string;
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={FIELD_ERROR}>
      {message}
    </p>
  );
}

export function RecordGameDialog({ open, players, game = null, onClose, onSave, today = todayIso() }: RecordGameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<GameFormValues>(() => (game ? gameToForm(game) : blankGameForm(today)));
  const [errors, setErrors] = useState<GameFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [openCommanderFor, setOpenCommanderFor] = useState<string | null>(null);
  const [saveDraft, setSaveDraft] = useState<GameSaveDraft>(() => openGameSaveDraft(game ? "edit" : "create"));

  const editing = game !== null;
  const seasonText = useMemo(() => {
    const id = seasonIdForDate(values.playedOn);
    return id ? seasonLabel(id) : null;
  }, [values.playedOn]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setValues(game ? gameToForm(game) : blankGameForm(today));
      setErrors({});
      setSaving(false);
      setOpenCommanderFor(null);
      // One key per opening of the form; retries of this form keep it.
      setSaveDraft(openGameSaveDraft(game ? "edit" : "create"));
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, game, today]);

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

  function patch(next: Partial<GameFormValues>) {
    setValues((current) => ({ ...current, ...next }));
  }

  function togglePlayer(player: PlayerSummary) {
    setValues((current) => {
      const seated = current.seats.some((seat) => seat.playerId === player.id);
      if (seated) {
        return {
          ...current,
          seats: current.seats.filter((seat) => seat.playerId !== player.id),
          winnerId: current.winnerId === player.id ? "" : current.winnerId,
        };
      }
      return { ...current, seats: addSeat(current.seats, player) };
    });
    setErrors((current) => ({ ...current, table: undefined, winnerId: undefined, form: undefined }));
  }

  function toggleFlavor(tag: FlavorTag) {
    setValues((current) => ({
      ...current,
      flavor: current.flavor.includes(tag)
        ? current.flavor.filter((value) => value !== tag)
        : [...current.flavor, tag],
    }));
  }

  const seatPlayers = useMemo(
    () =>
      players.flatMap((player) => {
        const seat = values.seats.find((candidate) => candidate.playerId === player.id);
        return seat ? [{ player, seat }] : [];
      }),
    [players, values.seats],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const found = validateGameForm(values, today);
    if (hasErrors(found)) {
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await onSave(formToSaveGame(values), saveDraft);
    } catch (error) {
      const fields = isApiRequestError(error) ? error.fields : {};
      const mapped = mapApiFieldErrors(fields);
      setErrors({
        ...mapped,
        form: Object.keys(mapped).length > 0 ? "Some details need fixing before this game can be saved." : messageForError(error),
      });
    } finally {
      setSaving(false);
    }
  }

  const tableAtLimit = values.seats.length >= LIMITS.tableMax;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="record-heading"
      onClick={(event) => {
        if (event.target === dialogRef.current && !saving) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto border-2 border-foreground bg-card p-0 text-card-foreground"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5 p-4 md:p-6">
        <div>
          <h2 id="record-heading" className="font-display text-3xl leading-none">
            {editing ? "Edit this game" : "Record a game"}
          </h2>
          <p className="mt-1.5 text-[15px] text-ink-soft">
            {seasonText ? `${seasonText}. ` : null}
            {editing ? "Change anything and save the whole game again." : "Fill in what happened at the table."}
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="game-date" className={LABEL}>
            Date played
          </label>
          <input
            id="game-date"
            type="date"
            value={values.playedOn}
            max={today}
            onChange={(event) => patch({ playedOn: event.target.value })}
            aria-invalid={Boolean(errors.playedOn)}
            aria-describedby={errors.playedOn ? "game-date-error" : undefined}
            className={cn(FIELD, errors.playedOn && "border-destructive")}
          />
          <FieldError id="game-date-error" message={errors.playedOn} />
          <p className="text-[13px] leading-snug text-ink-faint">Today or earlier. Games belong to the season their date falls in.</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="game-turn" className={LABEL}>
            Turn the game ended
          </label>
          <input
            id="game-turn"
            type="number"
            inputMode="numeric"
            min={LIMITS.turnCountMin}
            max={LIMITS.turnCountMax}
            step={1}
            value={values.turnCount}
            onChange={(event) => patch({ turnCount: event.target.value })}
            aria-invalid={Boolean(errors.turnCount)}
            aria-describedby={errors.turnCount ? "game-turn-error" : "game-turn-hint"}
            className={cn(FIELD, errors.turnCount && "border-destructive")}
          />
          <FieldError id="game-turn-error" message={errors.turnCount} />
          <p id="game-turn-hint" className="text-[13px] leading-snug text-ink-faint">
            {editing && game?.turnCount === null
              ? "This game was saved before turns were kept. Add the turn to save any change."
              : `A whole number from ${LIMITS.turnCountMin} to ${LIMITS.turnCountMax}.`}
          </p>
        </div>

        <fieldset className="space-y-2" aria-describedby={errors.table ? "game-table-error" : undefined}>
          <legend className={LABEL}>At the table</legend>
          <p className="text-[15px] text-ink-soft">
            Everyone who played, the winner included. {LIMITS.tableMin} to {LIMITS.tableMax} players.
          </p>
          {players.length === 0 ? (
            <p className="border-2 border-border px-3 py-2 text-[15px] text-ink-soft">
              This pod has no players yet. Add players first, then record a game.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
              {players.map((player) => {
                const seated = values.seats.some((seat) => seat.playerId === player.id);
                const disabled = !seated && tableAtLimit;
                return (
                  <label
                    key={player.id}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-2 text-base",
                      disabled && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="pixel-check"
                      checked={seated}
                      disabled={disabled}
                      onChange={() => togglePlayer(player)}
                    />
                    <span className="min-w-0 break-words">{player.name}</span>
                    <ManaPips colors={colorsForPlayer(player)} className="ml-auto" />
                  </label>
                );
              })}
            </div>
          )}
          <FieldError id="game-table-error" message={errors.table} />
        </fieldset>

        {seatPlayers.length > 0 ? (
          <fieldset className="space-y-2">
            <legend className={LABEL}>Commanders at the table</legend>
            <p className="text-[15px] text-ink-soft">
              Each seat starts with the player&rsquo;s usual commander. Change any that played something else.
            </p>
            <ul className="space-y-2">
              {seatPlayers.map(({ player, seat }) => (
                <li key={player.id} className="border-2 border-border p-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-base font-bold uppercase tracking-wide">{player.name}</span>
                    <CommanderLabel
                      card={seat.commander}
                      size={26}
                      showManaCost
                      emptyLabel="No commander recorded"
                      className="min-w-0"
                      nameClassName="text-[15px] text-ink-soft"
                    />
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {seat.commander && player.commander && seat.commander.id !== player.commander.id ? (
                        <button
                          type="button"
                          onClick={() =>
                            setValues((current) => ({
                              ...current,
                              seats: setSeatCommander(current.seats, player.id, player.commander),
                            }))
                          }
                          className="min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground"
                        >
                          Use usual
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-expanded={openCommanderFor === player.id}
                        onClick={() => setOpenCommanderFor((current) => (current === player.id ? null : player.id))}
                        className="min-h-10 border-2 border-ink-soft px-2 text-[13px] font-bold uppercase tracking-[0.06em] hover:border-foreground"
                      >
                        {openCommanderFor === player.id ? "Close search" : "Change"}
                      </button>
                    </div>
                  </div>
                  {openCommanderFor === player.id ? (
                    <div className="mt-2">
                      <CommanderSearch
                        id={`game-commander-${player.id}`}
                        label={`Commander for ${player.name}`}
                        autoFocus
                        onSelect={(card) => {
                          setValues((current) => ({
                            ...current,
                            seats: setSeatCommander(current.seats, player.id, card),
                          }));
                          setOpenCommanderFor(null);
                        }}
                        hint="Leave the search empty to keep the current commander."
                      />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}

        <fieldset className="space-y-2" aria-describedby={errors.winnerId ? "game-winner-error" : undefined}>
          <legend className={LABEL}>Who won</legend>
          {values.seats.length === 0 ? (
            <p className="text-[15px] text-ink-soft">Pick the table first, then choose the winner.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {seatPlayers.map(({ player, seat }) => (
                <label
                  key={player.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2 border-2 border-border px-3 py-2 has-[:checked]:border-gold has-[:checked]:bg-gold/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
                >
                  <input
                    type="radio"
                    name="winner"
                    value={player.id}
                    checked={values.winnerId === player.id}
                    onChange={() => {
                      patch({ winnerId: player.id });
                      setErrors((current) => ({ ...current, winnerId: undefined, form: undefined }));
                    }}
                    className="sr-only"
                  />
                  <span className="text-base font-bold uppercase">{player.name}</span>
                  <ManaPips colors={seat.commander?.colorIdentity ?? []} className="ml-auto" />
                </label>
              ))}
            </div>
          )}
          <FieldError id="game-winner-error" message={errors.winnerId} />
        </fieldset>

        <fieldset className="space-y-2" aria-describedby={errors.flavor ? "game-flavor-error" : undefined}>
          <legend className={LABEL}>Flavor</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {FLAVOR_TAGS.map((tag) => (
              <label key={tag} className="flex min-h-11 cursor-pointer items-center gap-2 text-base">
                <input
                  type="checkbox"
                  className="pixel-check"
                  checked={values.flavor.includes(tag)}
                  onChange={() => toggleFlavor(tag)}
                />
                {tag}
              </label>
            ))}
          </div>
          <FieldError id="game-flavor-error" message={errors.flavor} />
        </fieldset>

        <div className="space-y-2">
          <label htmlFor="game-how-won" className={LABEL}>
            How it was won <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <input
            id="game-how-won"
            type="text"
            value={values.howWon}
            maxLength={LIMITS.howWon}
            placeholder="For example: goblins, two turns after the Sol Ring"
            onChange={(event) => patch({ howWon: event.target.value })}
            aria-invalid={Boolean(errors.howWon)}
            aria-describedby={errors.howWon ? "game-how-won-error" : undefined}
            className={cn(FIELD, errors.howWon && "border-destructive")}
          />
          <FieldError id="game-how-won-error" message={errors.howWon} />
        </div>

        <div className="space-y-2">
          <label htmlFor="game-one-sidedness" className={LABEL}>
            How one-sided was it?{" "}
            <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <select
            id="game-one-sidedness"
            value={values.oneSidedness}
            onChange={(event) => patch({ oneSidedness: event.target.value })}
            aria-invalid={Boolean(errors.oneSidedness)}
            aria-describedby={errors.oneSidedness ? "game-one-sidedness-error" : undefined}
            className={cn(FIELD, errors.oneSidedness && "border-destructive")}
          >
            <option value="">Not rated</option>
            {Array.from({ length: ONE_SIDEDNESS_MAX - ONE_SIDEDNESS_MIN + 1 }, (_, index) => {
              const score = ONE_SIDEDNESS_MIN + index;
              return (
                <option key={score} value={String(score)}>
                  {score} · {oneSidednessLabel(score)}
                </option>
              );
            })}
          </select>
          <FieldError id="game-one-sidedness-error" message={errors.oneSidedness} />
        </div>

        <fieldset className="space-y-2" aria-describedby={errors.bracket ? "game-bracket-error" : "game-bracket-hint"}>
          <legend className={LABEL}>
            What bracket was the table?{" "}
            <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {BRACKETS.map((bracket) => (
              <label
                key={bracket}
                className="flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 border-2 border-border px-1 py-1.5 text-center has-[:checked]:border-gold has-[:checked]:bg-gold/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
              >
                <input
                  type="radio"
                  name="bracket"
                  value={String(bracket)}
                  checked={values.bracket === String(bracket)}
                  onChange={() => {
                    patch({ bracket: String(bracket) });
                    setErrors((current) => ({ ...current, bracket: undefined, form: undefined }));
                  }}
                  className="sr-only"
                />
                <span aria-hidden="true" className="font-display text-2xl leading-none">
                  {bracket}
                </span>
                <span className="text-[13px] leading-snug text-ink-soft">{bracketName(bracket)}</span>
                <span className="sr-only">Bracket {bracket}</span>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                patch({ bracket: "" });
                setErrors((current) => ({ ...current, bracket: undefined, form: undefined }));
              }}
              disabled={values.bracket === ""}
              className="min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground disabled:opacity-50"
            >
              No bracket
            </button>
            <p id="game-bracket-hint" className="text-[13px] leading-snug text-ink-faint">
              Optional. Leave it empty if the table did not track it.
            </p>
          </div>
          <FieldError id="game-bracket-error" message={errors.bracket} />
        </fieldset>

        <div className="space-y-2">
          <label htmlFor="game-notes" className={LABEL}>
            Notes <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <textarea
            id="game-notes"
            value={values.notes}
            maxLength={LIMITS.notes}
            rows={3}
            onChange={(event) => patch({ notes: event.target.value })}
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? "game-notes-error" : undefined}
            className={cn(
              FIELD,
              "h-auto min-h-20 py-2",
              errors.notes && "border-destructive",
            )}
          />
          <FieldError id="game-notes-error" message={errors.notes} />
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
            {saving ? "Saving…" : editing ? "Save changes" : "Save game"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
