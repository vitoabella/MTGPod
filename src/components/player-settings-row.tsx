import { useEffect, useRef, useState, type FormEvent } from "react";

import { CommanderSearch } from "@/components/commander-search";
import { CommanderLabel } from "@/components/commander-label";
import { Button } from "@/components/ui/button";
import { isApiRequestError, messageForError } from "@/lib/api";
import {
  mapPlayerSettingsErrors,
  playerRenameChanged,
  playerRenameError,
  type PlayerSettingsErrors,
} from "@/lib/pod-settings";
import { cn } from "@/lib/utils";
import { LIMITS, type CommanderCard, type PlayerSummary } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
const SMALL_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground disabled:opacity-40";

type PlayerSettingsRowProps = {
  player: PlayerSummary;
  players: readonly PlayerSummary[];
  /** True when at least one recorded game includes this player. */
  hasGames: boolean;
  /** False while the season checks are loading or failed. */
  playedKnown: boolean;
  /** The page's decision to offer removal, from the played-player checks. */
  canRemove: boolean;
  /** Another action on this row is in flight. */
  busy: boolean;
  /** Ask this row to put its name field in focus, for a failed removal. */
  renameFocus: boolean;
  /** The API's message after a refused removal, shown with the rename offer. */
  renameNotice: string | null;
  onRenameFocusDone: () => void;
  onRename: (name: string) => Promise<void>;
  onCommander: (commander: CommanderCard | null) => Promise<void>;
  onRemove: () => void;
};

/** One player in the settings roster: rename, change the usual commander, remove. */
export function PlayerSettingsRow({
  player,
  players,
  hasGames,
  playedKnown,
  canRemove,
  busy,
  renameFocus,
  renameNotice,
  onRenameFocusDone,
  onRename,
  onCommander,
  onRemove,
}: PlayerSettingsRowProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(player.name);
  const [errors, setErrors] = useState<PlayerSettingsErrors>({});
  const [savingName, setSavingName] = useState(false);
  const [savingCommander, setSavingCommander] = useState(false);
  const [commanderOpen, setCommanderOpen] = useState(false);
  const [commanderError, setCommanderError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    setName(player.name);
  }, [player.id, player.name]);

  useEffect(() => {
    if (!renameFocus) return;
    setName(player.name);
    nameRef.current?.scrollIntoView({ block: "nearest" });
    nameRef.current?.focus();
    nameRef.current?.select();
    onRenameFocusDone();
  }, [renameFocus, onRenameFocusDone, player.name]);

  const rowBusy = busy || savingName || savingCommander;
  const nameUnchanged = !playerRenameChanged(name, player);

  async function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rowBusy) return;

    const problem = playerRenameError(name, players, player.id);
    if (problem) {
      setErrors({ name: problem });
      return;
    }
    if (nameUnchanged) return;

    setErrors({});
    setSavedMessage(null);
    setSavingName(true);
    try {
      await onRename(name.trim());
      setSavedMessage("Name saved.");
    } catch (error) {
      if (isApiRequestError(error) && Object.keys(error.fields).length > 0) {
        setErrors(mapPlayerSettingsErrors(error.fields));
      } else {
        setErrors({ form: messageForError(error) });
      }
    } finally {
      setSavingName(false);
    }
  }

  async function changeCommander(commander: CommanderCard | null) {
    if (rowBusy) return;
    setCommanderError(null);
    setSavedMessage(null);
    setSavingCommander(true);
    try {
      await onCommander(commander);
      setCommanderOpen(false);
      setSavedMessage(commander ? "Commander saved." : "Commander cleared.");
    } catch (error) {
      setCommanderError(messageForError(error));
    } finally {
      setSavingCommander(false);
    }
  }

  return (
    <li className="border-b-2 border-border py-4">
      <form onSubmit={submitRename} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor={`settings-name-${player.id}`} className={LABEL}>
            Name<span className="sr-only"> for {player.name}</span>
          </label>
          <input
            ref={nameRef}
            id={`settings-name-${player.id}`}
            type="text"
            value={name}
            maxLength={LIMITS.playerName}
            onChange={(event) => {
              setName(event.target.value);
              setSavedMessage(null);
              setErrors((current) => ({ ...current, name: undefined, form: undefined }));
            }}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `settings-name-error-${player.id}` : undefined}
            className={cn(FIELD, errors.name && "border-destructive")}
          />
          {errors.name ? (
            <p id={`settings-name-error-${player.id}`} className={FIELD_ERROR}>
              {errors.name}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center sm:pt-[1.65rem]">
          <Button
            type="submit"
            variant="pixel-outline"
            size="lg"
            className="h-11 px-3 md:h-10"
            disabled={rowBusy || nameUnchanged}
          >
            {savingName ? "Saving…" : "Save name"}
            <span className="sr-only"> for {player.name}</span>
          </Button>
        </div>
      </form>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
          <CommanderLabel
            card={player.commander}
            size={26}
            showPips
            className="min-w-0"
            nameClassName="text-ink-soft"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-expanded={commanderOpen}
            onClick={() => {
              setCommanderOpen((current) => !current);
              setCommanderError(null);
            }}
            className={SMALL_ACTION}
            disabled={savingCommander}
          >
            {player.commander ? "Change commander" : "Add commander"}
            <span className="sr-only"> for {player.name}</span>
          </button>
          {player.commander ? (
            <button
              type="button"
              onClick={() => void changeCommander(null)}
              className={SMALL_ACTION}
              disabled={rowBusy}
            >
              Clear commander<span className="sr-only"> for {player.name}</span>
            </button>
          ) : null}
          {canRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className={SMALL_ACTION}
              disabled={rowBusy}
            >
              Remove<span className="sr-only"> {player.name}</span>
            </button>
          ) : null}
        </div>
      </div>

      {commanderOpen ? (
        <div className="mt-3">
          <CommanderSearch
            id={`settings-commander-${player.id}`}
            label={`Commander for ${player.name}`}
            autoFocus
            onSelect={(card) => void changeCommander(card)}
            hint="Optional. The commander this player usually brings."
          />
        </div>
      ) : null}

      {hasGames ? (
        <p className="mt-2 text-[13px] leading-snug text-ink-faint">
          Has played games, so this player cannot be removed. Rename this player instead.
        </p>
      ) : playedKnown ? (
        <p className="mt-2 text-[13px] leading-snug text-ink-faint">
          No recorded games. Removing the name leaves every game untouched.
        </p>
      ) : (
        <p className="mt-2 text-[13px] leading-snug text-ink-faint">
          Checking this player&rsquo;s games. Removal is hidden until that check finishes.
        </p>
      )}

      {renameNotice ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {renameNotice}
        </p>
      ) : null}
      {errors.form ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {errors.form}
        </p>
      ) : null}
      {commanderError ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {commanderError}
        </p>
      ) : null}
      {savedMessage ? (
        <p role="status" className="mt-2 text-[13px] text-ink-faint">
          {savedMessage}
        </p>
      ) : null}
    </li>
  );
}
