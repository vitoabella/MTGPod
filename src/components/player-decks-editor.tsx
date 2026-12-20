/**
 * The decks one roster name keeps, and the way to add, rename and remove
 * them. It stands on the pod settings, where whoever may record keeps the
 * roster's decks, and on My profile, where the account behind a claimed name
 * keeps its own. Each change is saved at once, and the name is handed back as
 * it stands after it.
 */
import { useState, type FormEvent } from "react";

import { CommanderSearch } from "@/components/commander-search";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { QuietAction } from "@/components/quiet-action";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { LIMITS, type CommanderCard, type PlayerDeck, type PlayerSummary } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
/** The one row that says "Add deck" and the form it opens share this id, so the label points at the button. */
const ADD_ID = "add";

type PlayerDecksEditorProps = {
  podName: string;
  player: PlayerSummary;
  /** The pod's key, for whoever may record. The account that claimed the name needs none for its own decks. */
  ownerKey?: string | null;
  /** The name as it stands after each change. */
  onChange: (player: PlayerSummary) => void;
  className?: string;
};

type DeckFieldErrors = { commanderCardId?: string; nickname?: string };

/** An error's messages, sorted into the field each belongs beside and whatever is left for the form. */
function deckErrors(error: unknown): { fields: DeckFieldErrors; form: string | null } {
  if (!isApiRequestError(error)) return { fields: {}, form: messageForError(error) };
  const { commanderCardId, nickname, body, ...rest } = error.fields;
  const named = [commanderCardId, nickname].filter(Boolean).length > 0;
  const other = [body, ...Object.values(rest)].find((message) => typeof message === "string" && message.length > 0);
  return {
    fields: { commanderCardId, nickname },
    form: other ?? (named ? null : messageForError(error)),
  };
}

export function PlayerDecksEditor({ podName, player, ownerKey = null, onChange, className }: PlayerDecksEditorProps) {
  const [adding, setAdding] = useState(false);
  const [commander, setCommander] = useState<CommanderCard | null>(null);
  const [nickname, setNickname] = useState("");
  /** The deck whose nickname is being changed, or null. */
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  /** What is being saved: the new deck, a rename, or one deck's removal. */
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ fields: DeckFieldErrors; form: string | null }>({ fields: {}, form: null });

  function forgetErrors() {
    setErrors({ fields: {}, form: null });
  }

  function openAdd() {
    setCommander(null);
    setNickname("");
    forgetErrors();
    setRenamingId(null);
    setAdding(true);
  }

  function closeAdd() {
    setAdding(false);
    forgetErrors();
  }

  async function addDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // The commander is chosen from the search before the form is sent, so a missing one is the form's own message.
    if (!commander) {
      setErrors({ fields: { commanderCardId: "Choose the deck's commander." }, form: null });
      return;
    }

    setBusy(ADD_ID);
    forgetErrors();
    try {
      const response = await api.addDeck(
        podName,
        player.id,
        { commanderCardId: commander.id, nickname: nickname.trim() || null },
        ownerKey,
      );
      onChange(response.player);
      setAdding(false);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  function openRename(deck: PlayerDeck) {
    setRenameValue(deck.nickname ?? "");
    forgetErrors();
    setAdding(false);
    setRenamingId(deck.id);
  }

  function closeRename() {
    setRenamingId(null);
    forgetErrors();
  }

  async function renameDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || renamingId === null) return;

    setBusy(renamingId);
    forgetErrors();
    try {
      const response = await api.renameDeck(podName, player.id, renamingId, { nickname: renameValue.trim() || null }, ownerKey);
      onChange(response.player);
      setRenamingId(null);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  async function removeDeck(deck: PlayerDeck) {
    if (busy) return;
    setBusy(deck.id);
    forgetErrors();
    try {
      await api.deleteDeck(podName, player.id, deck.id, ownerKey);
      onChange({ ...player, decks: player.decks.filter((entry) => entry.id !== deck.id) });
      if (renamingId === deck.id) setRenamingId(null);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  const atLimit = player.decks.length >= LIMITS.decksPerPlayer;

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex min-h-10 items-center justify-between gap-x-4">
        <p className={LABEL}>Decks</p>
        <QuietAction
          id={`decks-${player.id}-${ADD_ID}`}
          onClick={openAdd}
          disabled={busy !== null || atLimit}
          aria-expanded={adding}
          aria-controls={adding ? `decks-${player.id}-form` : undefined}
        >
          Add deck<span className="sr-only"> for {player.name}</span>
        </QuietAction>
      </div>

      {player.decks.length === 0 && !adding ? (
        <p className="text-[15px] leading-snug text-ink-soft">
          No decks set up. Recording a game searches Scryfall for {player.name}&rsquo;s commander.
        </p>
      ) : null}

      {player.decks.length > 0 ? (
        <ul aria-label={`${player.name}'s decks`} className="mt-2 space-y-2">
          {player.decks.map((deck) => (
            <li key={deck.id} className="border-2 border-border px-2 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-[15px] leading-snug">
                    <ManaPips colors={deck.commander.colorIdentity} />
                    {deck.nickname ? (
                      <>
                        <span className="break-words font-bold">{deck.nickname}</span>
                        <span aria-hidden="true" className="text-ink-faint">
                          ·
                        </span>
                      </>
                    ) : null}
                    <span className="min-w-0 break-words text-ink-soft">{deck.commander.name}</span>
                  </p>
                  {deck.commander.manaCost ? <ManaCost cost={deck.commander.manaCost} size={14} className="mt-1" /> : null}
                </div>
                {renamingId === deck.id ? null : (
                  <div className="flex flex-wrap items-center gap-2">
                    <QuietAction onClick={() => openRename(deck)} disabled={busy !== null}>
                      Rename<span className="sr-only"> {deck.nickname ?? deck.commander.name} for {player.name}</span>
                    </QuietAction>
                    <QuietAction onClick={() => void removeDeck(deck)} disabled={busy !== null}>
                      {busy === deck.id ? "Removing…" : "Remove"}
                      <span className="sr-only">
                        {" "}
                        {deck.nickname ?? deck.commander.name} for {player.name}
                      </span>
                    </QuietAction>
                  </div>
                )}
              </div>

              {renamingId === deck.id ? (
                <form onSubmit={renameDeck} noValidate className="mt-2 flex flex-wrap items-start gap-2 border-t-2 border-border pt-2">
                  <div className="min-w-0 flex-1 basis-40">
                    <label htmlFor={`decks-${deck.id}-nickname`} className={LABEL}>
                      Nickname
                    </label>
                    <input
                      id={`decks-${deck.id}-nickname`}
                      type="text"
                      value={renameValue}
                      maxLength={LIMITS.deckNickname}
                      placeholder={deck.commander.name}
                      autoComplete="off"
                      onChange={(event) => setRenameValue(event.target.value)}
                      aria-invalid={Boolean(errors.fields.nickname)}
                      aria-describedby={errors.fields.nickname ? `decks-${deck.id}-nickname-error` : undefined}
                      className={cn(FIELD, "mt-1", errors.fields.nickname && "border-destructive")}
                    />
                    {errors.fields.nickname ? (
                      <p id={`decks-${deck.id}-nickname-error`} className={cn(FIELD_ERROR, "mt-1")}>
                        {errors.fields.nickname}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex gap-2 pt-6">
                    <QuietAction type="submit" disabled={busy !== null}>
                      {busy === deck.id ? "Saving…" : "Save"}
                    </QuietAction>
                    <QuietAction onClick={closeRename} disabled={busy !== null}>
                      Cancel
                    </QuietAction>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {adding ? (
        <form
          id={`decks-${player.id}-form`}
          onSubmit={addDeck}
          noValidate
          className="mt-2 space-y-3 border-2 border-border p-2"
        >
          <CommanderSearch
            id={`decks-${player.id}-commander`}
            label={`Commander for the new deck`}
            autoFocus
            onSelect={(card) => {
              setCommander(card);
              setErrors((current) => ({ ...current, fields: { ...current.fields, commanderCardId: undefined } }));
            }}
          />
          {commander ? (
            <p className="flex flex-wrap items-center gap-x-2 text-[15px] leading-snug">
              <ManaPips colors={commander.colorIdentity} />
              <span className="min-w-0 break-words text-ink-soft">{commander.name}</span>
              {commander.manaCost ? <ManaCost cost={commander.manaCost} size={14} /> : null}
            </p>
          ) : null}
          {errors.fields.commanderCardId ? (
            <p className={FIELD_ERROR}>{errors.fields.commanderCardId}</p>
          ) : null}

          <div>
            <label htmlFor={`decks-${player.id}-nickname`} className={LABEL}>
              Nickname <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
            </label>
            <input
              id={`decks-${player.id}-nickname`}
              type="text"
              value={nickname}
              maxLength={LIMITS.deckNickname}
              placeholder="Roku goad"
              autoComplete="off"
              onChange={(event) => setNickname(event.target.value)}
              aria-invalid={Boolean(errors.fields.nickname)}
              aria-describedby={errors.fields.nickname ? `decks-${player.id}-nickname-error` : undefined}
              className={cn(FIELD, "mt-1", errors.fields.nickname && "border-destructive")}
            />
            {errors.fields.nickname ? (
              <p id={`decks-${player.id}-nickname-error`} className={cn(FIELD_ERROR, "mt-1")}>
                {errors.fields.nickname}
              </p>
            ) : null}
          </div>

          {errors.form ? (
            <p role="alert" className={FIELD_ERROR}>
              {errors.form}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <QuietAction type="submit" disabled={busy !== null}>
              {busy === ADD_ID ? "Adding…" : "Add deck"}
            </QuietAction>
            <QuietAction onClick={closeAdd} disabled={busy !== null}>
              Cancel
            </QuietAction>
          </div>
        </form>
      ) : null}

      {!adding && errors.form ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {errors.form}
        </p>
      ) : null}
    </div>
  );
}
