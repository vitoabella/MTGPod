import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { CommanderSearch } from "@/components/commander-search";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { NumberStepper } from "@/components/number-stepper";
import { PixelCaret } from "@/components/pixel-select";
import { BarSlider, CellSlider } from "@/components/pixel-slider";
import { Button } from "@/components/ui/button";
import { isApiRequestError, messageForError } from "@/lib/api";
import { BRACKETS, BRACKET_NAMES, bracketDescription, bracketPositionName } from "@/lib/brackets";
import {
  addSeat,
  blankGameForm,
  formToSaveGame,
  gameToForm,
  hasErrors,
  mapApiFieldErrors,
  seatDeck,
  setSeatCommander,
  setSeatDeck,
  setSeatTurnOneSolRing,
  validateGameForm,
  withLastBracket,
  type GameFormErrors,
  type GameFormValues,
  type SeatDraft,
} from "@/lib/game-form";
import { openGameSaveDraft, type GameSaveDraft } from "@/lib/idempotency";
import { colorsForPlayer, oneSidednessLabel, todayIso } from "@/lib/pod-view";
import { seasonIdForDate, seasonNumber } from "@/lib/season-view";
import { cn } from "@/lib/utils";
import {
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  type CommanderCard,
  type GameRecord,
  type PlayerDeck,
  type PlayerSummary,
  type SaveGameRequest,
  type SaveGameResponse,
} from "@shared/api";
import { formatBracket } from "@shared/bracket";

type RecordGameDialogProps = {
  open: boolean;
  players: readonly PlayerSummary[];
  /** Every season the pod has games in, newest first, so the form can say which season it is recording. */
  seasonIds: readonly string[];
  /** The bracket the pod played at last, offered to a new game until the slider is touched. */
  lastBracket?: number | null;
  /** The game being changed, or null when recording a new one. */
  game?: GameRecord | null;
  onClose: () => void;
  onSave: (body: SaveGameRequest, draft: GameSaveDraft) => Promise<SaveGameResponse>;
  /** A fixed "today" for tests and for a page left open past midnight. */
  today?: string;
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD_BOX =
  "w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground";
const FIELD = cn("h-11", FIELD_BOX, "md:h-10");
const TEXT_AREA = cn("block min-h-11 resize-none overflow-hidden py-2 leading-normal", FIELD_BOX, "md:min-h-10");
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
/** A printed tag that stands for a choice: outlined until it is picked, then filled gold. */
const TAG =
  "flex h-8 items-center border-2 px-2 text-[13px] font-bold uppercase tracking-[0.06em]";
const TAG_ON = "border-gold bg-gold text-background";
const TAG_OFF = "border-ink-soft/70 text-ink-soft hover:border-foreground hover:text-foreground";
const QUIET_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground";
/** The focus ring a label lends its hidden input. */
const TAG_FOCUS = "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";
const NUMERAL = "font-display text-3xl leading-none";

/** Where the bracket thumb rests, and which cells stay empty, while nothing is recorded. */
const BRACKET_RESTING = 3;
const ONE_SIDEDNESS_RESTING = 3;

/** The five brackets as stops under the slider: their numbers everywhere, their names where there is room. */
const BRACKET_MARKS = BRACKETS.map((bracket) => ({
  at: bracket,
  label: String(bracket),
  wideLabel: BRACKET_NAMES[bracket],
}));

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={FIELD_ERROR}>
      {message}
    </p>
  );
}

/**
 * A text box that starts at one line (or three for notes) and grows with what
 * is written, so a short line and a paragraph each take only the room they need.
 * It measures again when the form opens, when a font arrives or when the box
 * changes width, since each of those can change how many lines the text takes.
 */
function useAutosize(value: string, open: boolean) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const resize = () => {
      element.style.height = "0px";
      // scrollHeight leaves out the border, so the border is added back.
      element.style.height = `${element.scrollHeight + (element.offsetHeight - element.clientHeight)}px`;
    };

    resize();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(element);
    document.fonts?.addEventListener("loadingdone", resize);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", resize);
    };
  }, [value, open]);

  return ref;
}

/** One way to seat a player: the commander they usually play, or one of the decks they keep. */
type SeatChoice = { key: string; nickname: string | null; commander: CommanderCard; deck: PlayerDeck | null };

/**
 * What the chooser offers a seated player: their own decks, oldest first, and
 * their usual commander first when none of their decks is built around it. A
 * player with no decks is offered nothing here and searches Scryfall instead.
 */
function seatChoices(player: PlayerSummary): SeatChoice[] {
  const decks: SeatChoice[] = player.decks.map((deck) => ({
    key: `deck-${deck.id}`,
    nickname: deck.nickname,
    commander: deck.commander,
    deck,
  }));
  const usual = player.commander;
  if (usual && !decks.some((choice) => choice.commander.id === usual.id)) {
    return [{ key: "usual", nickname: null, commander: usual, deck: null }, ...decks];
  }
  return decks;
}

export function RecordGameDialog({
  open,
  players,
  seasonIds,
  lastBracket = null,
  game = null,
  onClose,
  onSave,
  today = todayIso(),
}: RecordGameDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<GameFormValues>(() => (game ? gameToForm(game) : blankGameForm(today)));
  const [errors, setErrors] = useState<GameFormErrors>({});
  const [saving, setSaving] = useState(false);
  /** The seated player whose commander chooser stands open, or null. */
  const [openCommanderFor, setOpenCommanderFor] = useState<string | null>(null);
  /** The seated player whose chooser has turned to the Scryfall search, or null. */
  const [searchingFor, setSearchingFor] = useState<string | null>(null);
  // True once the slider has been moved in this opening, so the offered bracket is not put back.
  const [bracketTouched, setBracketTouched] = useState(false);
  const [saveDraft, setSaveDraft] = useState<GameSaveDraft>(() => openGameSaveDraft(game ? "edit" : "create"));
  const howWonRef = useAutosize(values.howWon, open);
  const notesRef = useAutosize(values.notes, open);

  const editing = game !== null;
  const seasonText = useMemo(() => {
    const id = seasonIdForDate(values.playedOn);
    return id ? seasonNumber(seasonIds, id) : null;
  }, [seasonIds, values.playedOn]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setValues(game ? gameToForm(game) : blankGameForm(today));
      setErrors({});
      setSaving(false);
      setOpenCommanderFor(null);
      setSearchingFor(null);
      setBracketTouched(false);
      // One key per opening of the form; retries of this form keep it.
      setSaveDraft(openGameSaveDraft(game ? "edit" : "create"));
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, game, today]);

  // A new game opens at the bracket the pod played at last. The figure can
  // arrive after the form is open, so it is offered until the slider is touched.
  useEffect(() => {
    if (!open || editing || bracketTouched || lastBracket === null) return;
    setValues((current) => (current.bracket === "" ? withLastBracket(current, lastBracket) : current));
  }, [open, editing, bracketTouched, lastBracket]);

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
    setOpenCommanderFor((current) => (current === player.id ? null : current));
    setSearchingFor((current) => (current === player.id ? null : current));
  }

  function clearError(field: "bracket" | "oneSidedness" | "winnerId") {
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  }

  /** Opens or closes one player's chooser; only one stands open at a time. A player with no decks opens straight onto the search. */
  function toggleChooser(player: PlayerSummary) {
    const opening = openCommanderFor !== player.id;
    setErrors((current) => ({ ...current, table: undefined, form: undefined }));
    setOpenCommanderFor(opening ? player.id : null);
    setSearchingFor(opening && player.decks.length === 0 ? player.id : null);
  }

  function closeChooser() {
    setOpenCommanderFor(null);
    setSearchingFor(null);
  }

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
  const bracket = values.bracket === "" ? null : Number(values.bracket);
  const bracketText = bracket === null ? "" : formatBracket(bracket);
  const oneSidedness = values.oneSidedness === "" ? null : Number(values.oneSidedness);
  // A game saved before a figure was kept has to be given one before any change can be saved.
  const turnHint = editing && game.turnCount === null;
  const oneSidednessHint = editing && game.oneSidedness === null && oneSidedness === null;
  const bracketHint = editing && game.bracket === null && bracket === null;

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
          {seasonText ? <p className="mt-1.5 text-[15px] text-ink-soft">Season {seasonText}</p> : null}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <div className="min-w-0 space-y-2">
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
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="game-turn" className={LABEL}>
              Turn the game ended
            </label>
            <NumberStepper
              id="game-turn"
              value={values.turnCount}
              min={LIMITS.turnCountMin}
              max={LIMITS.turnCountMax}
              onChange={(turnCount) => patch({ turnCount })}
              decreaseLabel="One turn earlier"
              increaseLabel="One turn later"
              invalid={Boolean(errors.turnCount)}
              describedBy={errors.turnCount ? "game-turn-error" : turnHint ? "game-turn-hint" : undefined}
            />
            <FieldError id="game-turn-error" message={errors.turnCount} />
            {turnHint ? (
              <p id="game-turn-hint" className="text-[13px] leading-snug text-ink-faint">
                This game was saved before turns were kept. Add the turn to save any change.
              </p>
            ) : null}
          </div>
        </div>

        <fieldset
          className="min-w-0 space-y-2"
          aria-describedby={errors.table ? "game-table-error" : errors.winnerId ? "game-winner-error" : undefined}
        >
          <legend className={LABEL}>At the table</legend>
          {players.length === 0 ? (
            <p className="border-2 border-border px-3 py-2 text-[15px] text-ink-soft">
              This pod has no players yet. Add players first, then record a game.
            </p>
          ) : (
            <ul className="space-y-2">
              {players.map((player) => (
                <SeatRow
                  key={player.id}
                  player={player}
                  seat={values.seats.find((candidate) => candidate.playerId === player.id) ?? null}
                  winner={values.winnerId === player.id}
                  disabled={tableAtLimit && !values.seats.some((candidate) => candidate.playerId === player.id)}
                  chooserOpen={openCommanderFor === player.id}
                  searching={searchingFor === player.id}
                  onToggleSeat={() => togglePlayer(player)}
                  onToggleSolRing={(turnOneSolRing) => {
                    setValues((current) => ({
                      ...current,
                      seats: setSeatTurnOneSolRing(current.seats, player.id, turnOneSolRing),
                    }));
                    setErrors((current) => ({ ...current, table: undefined, form: undefined }));
                  }}
                  onToggleChooser={() => toggleChooser(player)}
                  onSearch={() => setSearchingFor(player.id)}
                  onPickDeck={(deck) => {
                    setValues((current) => ({ ...current, seats: setSeatDeck(current.seats, player.id, deck) }));
                    closeChooser();
                  }}
                  onPickCommander={(card) => {
                    setValues((current) => ({
                      ...current,
                      seats: setSeatCommander(current.seats, player.id, card),
                    }));
                    closeChooser();
                  }}
                  onPickUsual={() => {
                    setValues((current) => ({
                      ...current,
                      seats: setSeatCommander(current.seats, player.id, player.commander),
                    }));
                    closeChooser();
                  }}
                  onWin={() => {
                    patch({ winnerId: player.id });
                    clearError("winnerId");
                  }}
                />
              ))}
            </ul>
          )}
          <FieldError id="game-table-error" message={errors.table} />
          <FieldError id="game-winner-error" message={errors.winnerId} />
        </fieldset>

        <div className="space-y-2">
          <label htmlFor="game-how-won" className={LABEL}>
            How it was won <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <textarea
            ref={howWonRef}
            id="game-how-won"
            rows={1}
            value={values.howWon}
            maxLength={LIMITS.howWon}
            placeholder="Turn 1 Sol Ring into Arcane Signet into Krenko :'0"
            onChange={(event) => patch({ howWon: event.target.value })}
            aria-invalid={Boolean(errors.howWon)}
            aria-describedby={errors.howWon ? "game-how-won-error" : undefined}
            className={cn(TEXT_AREA, errors.howWon && "border-destructive")}
          />
          <FieldError id="game-how-won-error" message={errors.howWon} />
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between gap-x-4">
            <label htmlFor="game-one-sidedness" className={LABEL}>
              One-sidedness
            </label>
            <p aria-hidden="true" className={cn(NUMERAL, oneSidedness === null && "text-ink-faint")}>
              {oneSidedness ?? "—"}
            </p>
          </div>
          <CellSlider
            id="game-one-sidedness"
            value={values.oneSidedness}
            restingValue={ONE_SIDEDNESS_RESTING}
            min={ONE_SIDEDNESS_MIN}
            max={ONE_SIDEDNESS_MAX}
            cellLabel={(score) => String(score)}
            valueText={oneSidedness === null ? undefined : `${oneSidedness}, ${oneSidednessLabel(oneSidedness) ?? ""}`}
            onChange={(score) => {
              patch({ oneSidedness: score });
              clearError("oneSidedness");
            }}
            invalid={Boolean(errors.oneSidedness)}
            describedBy={
              errors.oneSidedness
                ? "game-one-sidedness-error"
                : oneSidednessHint
                  ? "game-one-sidedness-hint"
                  : oneSidedness !== null
                    ? "game-one-sidedness-readout"
                    : undefined
            }
          />
          {oneSidedness !== null ? (
            <p id="game-one-sidedness-readout" className="text-[15px] text-ink-soft">
              {oneSidednessLabel(oneSidedness)}
            </p>
          ) : null}
          {oneSidednessHint ? (
            <p id="game-one-sidedness-hint" className="text-[13px] leading-snug text-ink-faint">
              This game was saved before one-sidedness was kept. Pick a score to save any change.
            </p>
          ) : null}
          <FieldError id="game-one-sidedness-error" message={errors.oneSidedness} />
        </div>

        <div className="space-y-2">
          <div className="flex items-end justify-between gap-x-4">
            <label htmlFor="game-bracket" className={LABEL}>
              Bracket
            </label>
            <p aria-hidden="true" className={cn(NUMERAL, bracket === null && "text-ink-faint")}>
              {bracketText || "—"}
            </p>
          </div>
          <BarSlider
            id="game-bracket"
            value={values.bracket}
            restingValue={BRACKET_RESTING}
            min={LIMITS.bracketMin}
            max={LIMITS.bracketMax}
            step={LIMITS.bracketStep}
            marks={BRACKET_MARKS}
            valueText={bracket === null ? undefined : `${bracketText}, ${bracketPositionName(bracket)}`}
            onChange={(value) => {
              patch({ bracket: value });
              setBracketTouched(true);
              clearError("bracket");
            }}
            invalid={Boolean(errors.bracket)}
            describedBy={
              errors.bracket
                ? "game-bracket-error"
                : bracketHint
                  ? "game-bracket-hint"
                  : bracket !== null
                    ? "game-bracket-readout"
                    : undefined
            }
          />
          {bracket !== null ? (
            <p id="game-bracket-readout" className="text-[15px] leading-snug text-ink-soft">
              <span className="text-foreground">{bracketPositionName(bracket)}</span> · {bracketDescription(bracket)}
            </p>
          ) : null}
          {bracketHint ? (
            <p id="game-bracket-hint" className="text-[13px] leading-snug text-ink-faint">
              This game was saved before brackets were kept. Pick one to save any change.
            </p>
          ) : null}
          <FieldError id="game-bracket-error" message={errors.bracket} />
        </div>

        <div className="space-y-2">
          <label htmlFor="game-notes" className={LABEL}>
            Notes <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
          </label>
          <textarea
            ref={notesRef}
            id="game-notes"
            rows={3}
            value={values.notes}
            maxLength={LIMITS.notes}
            onChange={(event) => patch({ notes: event.target.value })}
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? "game-notes-error" : undefined}
            className={cn(TEXT_AREA, "min-h-20 md:min-h-20", errors.notes && "border-destructive")}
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

type SeatRowProps = {
  player: PlayerSummary;
  /** The player's seat once they are at the table, or null while they sit out. */
  seat: SeatDraft | null;
  winner: boolean;
  /** True when the table is full and this player is not at it. */
  disabled: boolean;
  chooserOpen: boolean;
  /** True when the chooser shows the Scryfall search rather than the player's decks. */
  searching: boolean;
  onToggleSeat: () => void;
  onToggleSolRing: (turnOneSolRing: boolean) => void;
  onToggleChooser: () => void;
  onSearch: () => void;
  onPickDeck: (deck: PlayerDeck) => void;
  onPickCommander: (card: CommanderCard) => void;
  onPickUsual: () => void;
  onWin: () => void;
};

/**
 * One player at the table, in three lines: their name with the Won tag at its
 * right; the commander they played, with the name of the deck it came from;
 * and the Turn 1 Sol Ring tag with the way to choose the commander. The
 * chooser opens under the row and pushes the rows below it down, so nothing
 * it shows is ever hidden behind another row on a phone.
 */
function SeatRow({
  player,
  seat,
  winner,
  disabled,
  chooserOpen,
  searching,
  onToggleSeat,
  onToggleSolRing,
  onToggleChooser,
  onSearch,
  onPickDeck,
  onPickCommander,
  onPickUsual,
  onWin,
}: SeatRowProps) {
  const seated = seat !== null;
  const deck = seat ? seatDeck(seat, player) : null;
  const choices = seatChoices(player);
  const panelId = `game-commander-${player.id}`;

  /**
   * Whether a choice is the seat's. A deck is when the seat keeps that deck.
   * While the seat keeps none, a choice is the seat's when its commander is
   * the seat's and it is the only deck built around that commander: two decks
   * of one commander cannot both be the seat's, so neither is shown as it.
   */
  function isChosen(choice: SeatChoice): boolean {
    if (!seat) return false;
    if (choice.deck) {
      if (deck) return deck.id === choice.deck.id;
      return (
        seat.commander?.id === choice.commander.id &&
        player.decks.filter((entry) => entry.commander.id === choice.commander.id).length === 1
      );
    }
    return deck === null && seat.commander?.id === choice.commander.id;
  }

  // Without decks of their own, a player who was given another commander can return to their usual one.
  const showUseUsual =
    seated && choices.length === 0 && Boolean(player.commander) && seat.commander?.id !== player.commander?.id;

  return (
    <li
      className={cn(
        "border-2 px-2",
        seated ? (winner ? "border-gold bg-gold/10 py-2" : "border-border py-2") : "border-transparent py-2",
      )}
    >
      <div className="flex items-center gap-3">
        <label
          className={cn(
            "flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 md:min-h-10",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          <input
            type="checkbox"
            className="pixel-check"
            checked={seated}
            disabled={disabled}
            onChange={onToggleSeat}
            aria-label={`${player.name} at the table`}
          />
          <span className="min-w-0 break-words text-base font-bold uppercase tracking-wide">{player.name}</span>
          <ManaPips colors={seat?.commander?.colorIdentity ?? colorsForPlayer(player)} />
        </label>

        {seated ? (
          <label className={cn("flex min-h-11 shrink-0 cursor-pointer items-center md:min-h-10", TAG_FOCUS)}>
            <input
              type="radio"
              name="winner"
              value={player.id}
              checked={winner}
              onChange={onWin}
              aria-label={`${player.name} won`}
              className="sr-only"
            />
            <span className={cn(TAG, winner ? TAG_ON : TAG_OFF)}>Won</span>
          </label>
        ) : null}
      </div>

      {seated ? (
        <div className="mt-1 sm:pl-8">
          <div className="flex min-h-8 min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            {deck?.nickname ? (
              <>
                <span className="text-[15px] font-bold leading-snug">{deck.nickname}</span>
                <span aria-hidden="true" className="text-ink-faint">
                  ·
                </span>
              </>
            ) : null}
            <CommanderLabel
              card={seat.commander}
              size={26}
              showManaCost
              emptyLabel="No commander recorded"
              className="min-w-0"
              nameClassName="text-[15px] text-ink-soft"
            />
          </div>

          {/* On a phone the actions take a line of their own under the tag; from 640px they share the tag's line, at its right. */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <label className={cn("flex h-8 shrink-0 cursor-pointer items-center", TAG_FOCUS)}>
              <input
                type="checkbox"
                checked={seat.turnOneSolRing}
                onChange={(event) => onToggleSolRing(event.target.checked)}
                aria-label={`${player.name} had a turn 1 Sol Ring`}
                className="sr-only"
              />
              <span className={cn(TAG, seat.turnOneSolRing ? TAG_ON : TAG_OFF)}>Turn 1 Sol Ring</span>
            </label>

            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
              {showUseUsual ? (
                <button type="button" onClick={onPickUsual} className={QUIET_ACTION}>
                  Use usual
                </button>
              ) : null}
              <button
                type="button"
                aria-expanded={chooserOpen}
                aria-controls={chooserOpen ? panelId : undefined}
                onClick={onToggleChooser}
                className={cn(
                  QUIET_ACTION,
                  "inline-flex flex-1 items-center justify-between gap-2 border-ink-soft text-foreground sm:flex-none sm:justify-center",
                )}
              >
                Choose commander
                <PixelCaret open={chooserOpen} />
              </button>
            </div>
          </div>

          {chooserOpen ? (
            choices.length > 0 && !searching ? (
              <div id={panelId} className="mt-2 border-2 border-foreground bg-background">
                <div role="radiogroup" aria-label={`Commander for ${player.name}`} className="border-b-2 border-border">
                  {choices.map((choice) => {
                    const chosen = isChosen(choice);
                    return (
                      <label
                        key={choice.key}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-3 border-b border-border px-2 py-1.5 last:border-b-0 hover:bg-accent has-[:checked]:bg-gold/10",
                          TAG_FOCUS,
                        )}
                      >
                        <input
                          type="radio"
                          name={`game-commander-choice-${player.id}`}
                          value={choice.key}
                          checked={chosen}
                          onChange={() => (choice.deck ? onPickDeck(choice.deck) : onPickUsual())}
                          aria-label={choiceLabel(choice)}
                          className="sr-only"
                        />
                        <span aria-hidden="true" className={cn("h-3 w-1 shrink-0", chosen ? "bg-gold" : "bg-transparent")} />
                        <ManaPips colors={choice.commander.colorIdentity} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] leading-snug">
                            {choice.nickname ? (
                              <>
                                <span className="font-bold text-foreground">{choice.nickname}</span>
                                <span className="text-ink-faint"> · </span>
                              </>
                            ) : choice.deck ? null : (
                              <>
                                <span className="font-bold text-foreground">Usual</span>
                                <span className="text-ink-faint"> · </span>
                              </>
                            )}
                            <span className="text-ink-soft">{choice.commander.name}</span>
                          </span>
                          {choice.commander.manaCost ? (
                            <ManaCost cost={choice.commander.manaCost} size={14} className="mt-0.5" />
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={onSearch}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 px-2 text-left text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
                >
                  <span aria-hidden="true" className="h-3 w-1 shrink-0 bg-transparent" />
                  Another commander…
                </button>
              </div>
            ) : (
              <div id={panelId} className="mt-2">
                <CommanderSearch
                  id={`game-commander-search-${player.id}`}
                  label={`Commander for ${player.name}`}
                  autoFocus
                  onSelect={onPickCommander}
                />
              </div>
            )
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** What a screen reader calls one choice: the deck's nickname with its commander, or the commander alone. */
function choiceLabel(choice: SeatChoice): string {
  if (choice.nickname) return `${choice.nickname}, ${choice.commander.name}`;
  return choice.deck ? choice.commander.name : `Usual, ${choice.commander.name}`;
}
