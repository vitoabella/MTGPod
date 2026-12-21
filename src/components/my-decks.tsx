/**
 * My Decks: the decks an account keeps on its profile, lined up as a character
 * selection, a grid of tiles with the chosen deck large in a panel at the side.
 * Each deck is drawn by its commander's art (Scryfall's own crop,
 * shown whole in a frame of the commander's colors) with the deck's name under
 * it; the chosen deck stands large, named in the scoreboard face, with its
 * commander, its link and the actions that change it. An empty slot opens the
 * form that adds a deck: its commander, found by search, and an optional
 * nickname and link.
 *
 * The arrow keys move the choice through the tiles.
 */
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { CommanderArt, artBoxHeight, evenPixels } from "@/components/commander-art";
import { CommanderName } from "@/components/commander-hover-card";
import { CommanderSearch } from "@/components/commander-search";
import { Glyph } from "@/components/pixel-glyph";
import { ProfileArt } from "@/components/profile-art";
import { ScryfallCredit } from "@/components/scryfall-credit";
import { Button } from "@/components/ui/button";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { QuietAction } from "@/components/quiet-action";
import { useElementWidth } from "@/lib/pixel/use-element-width";
import { EMPTY_SLOT } from "@/lib/pixel/profile-art";
import { PIXEL } from "@/lib/pixel/scale";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  LIMITS,
  deckName,
  type AccountDeck,
  type CommanderCard,
  type SaveAccountDeckRequest,
  type UpdateAccountDeckRequest,
} from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FIELD =
  "h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10";
const FIELD_ERROR = "border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive";
/** The frame around a tile of art adds this much to the art's width: its own border, its margin and the window's groove. */
const ART_FRAME = 16;

type DeckFieldErrors = { commanderCardId?: string; nickname?: string; link?: string };
type DeckErrors = { fields: DeckFieldErrors; form: string | null };
type TileRefs = React.MutableRefObject<Map<string, HTMLButtonElement>>;

/** An error's messages, sorted into the field each belongs beside and whatever is left for the form. */
function deckErrors(error: unknown): DeckErrors {
  if (!isApiRequestError(error)) return { fields: {}, form: messageForError(error) };
  const { commanderCardId, nickname, link, body, ...rest } = error.fields;
  const named = [commanderCardId, nickname, link].filter(Boolean).length > 0;
  const other = [body, ...Object.values(rest)].find((message) => typeof message === "string" && message.length > 0);
  return {
    fields: { commanderCardId, nickname, link },
    form: other ?? (named ? null : messageForError(error)),
  };
}

export type MyDecksProps = {
  decks: readonly AccountDeck[];
  /** The decks as they stand after a change. */
  onChange: (decks: AccountDeck[]) => void;
  /** False under reduced motion, which holds the cursor still. */
  animate?: boolean;
  className?: string;
};

export function MyDecks({ decks, onChange, animate = true, className }: MyDecksProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = decks.find((deck) => deck.id === chosenId) ?? decks[0] ?? null;
  const [adding, setAdding] = useState(false);
  /** True while the chosen deck's nickname and link are being changed. */
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<DeckErrors>({ fields: {}, form: null });
  const tiles = useRef(new Map<string, HTMLButtonElement>());

  const atLimit = decks.length >= LIMITS.decksPerPlayer;

  function forgetErrors() {
    setErrors({ fields: {}, form: null });
  }

  function choose(id: string) {
    setChosenId(id);
    setEditing(false);
    setAdding(false);
    forgetErrors();
  }

  function openAdd() {
    setEditing(false);
    forgetErrors();
    setAdding(true);
  }

  function closeForm() {
    setAdding(false);
    setEditing(false);
    forgetErrors();
  }

  async function addDeck(body: SaveAccountDeckRequest) {
    setBusy("add");
    forgetErrors();
    try {
      onChange((await api.addMyDeck(body)).decks);
      setAdding(false);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  async function saveDeck(deckId: string, body: UpdateAccountDeckRequest) {
    setBusy(deckId);
    forgetErrors();
    try {
      onChange((await api.updateMyDeck(deckId, body)).decks);
      setEditing(false);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  async function removeDeck(deck: AccountDeck) {
    if (busy) return;
    setBusy(deck.id);
    forgetErrors();
    try {
      await api.deleteMyDeck(deck.id);
      onChange(decks.filter((entry) => entry.id !== deck.id));
      if (chosenId === deck.id) setChosenId(null);
      setEditing(false);
    } catch (error) {
      setErrors(deckErrors(error));
    } finally {
      setBusy(null);
    }
  }

  /** The arrow keys move the choice through the decks, as a character selection does. Bound to the tiles alone. */
  function onChooseKey(event: KeyboardEvent<HTMLElement>) {
    if (decks.length === 0) return;
    const index = chosen ? decks.indexOf(chosen) : 0;
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % decks.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + decks.length) % decks.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = decks.length - 1;
    else return;
    event.preventDefault();
    const deck = decks[next];
    if (!deck) return;
    choose(deck.id);
    const tile = tiles.current.get(deck.id);
    tile?.focus();
    tile?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** The chosen deck's detail, or the form that changes it. `artWidth` is the art shown above it, when the side panel has room for it. */
  function detail(artWidth: number | null): ReactNode {
    if (editing && chosen) {
      return (
        <DeckForm
          mode="edit"
          deck={chosen}
          busy={busy === chosen.id}
          errors={errors}
          onSubmit={(body) => saveDeck(chosen.id, body as UpdateAccountDeckRequest)}
          onCancel={closeForm}
        />
      );
    }
    return (
      <DeckDetail
        deck={chosen}
        artWidth={artWidth}
        busy={busy}
        onStartEdit={() => {
          setAdding(false);
          forgetErrors();
          setEditing(true);
        }}
        onRemove={() => void removeDeck(chosen)}
      />
    );
  }

  const roster: RosterProps = { decks, chosen, tiles, animate, atLimit, onAdd: openAdd, onChoose: choose, onChooseKey, detail };

  return (
    <div className={cn("min-w-0", className)}>
      <Roster {...roster} />

      {decks.length === 0 && !adding ? (
        <p className="mt-4 text-[15px] leading-snug text-ink-soft">
          No decks set up yet. Add a deck to pick its commander from Scryfall; recording a game then offers it in every pod.
        </p>
      ) : null}

      {adding ? <DeckForm mode="add" busy={busy === "add"} errors={errors} onSubmit={(body) => addDeck(body as SaveAccountDeckRequest)} onCancel={closeForm} /> : null}

      {!adding && !editing && errors.form ? (
        <p role="alert" className={cn(FIELD_ERROR, "mt-2")}>
          {errors.form}
        </p>
      ) : null}

      <ScryfallCredit className="mt-3" />
    </div>
  );
}

/* The chosen deck and the forms                                                       */

type DeckDetailProps = {
  deck: AccountDeck | null;
  /** The width of the art shown above the detail, when the look shows it there; null shows none. */
  artWidth: number | null;
  busy: string | null;
  onStartEdit: () => void;
  onRemove: () => void;
};

function DeckDetail({ deck, artWidth, busy, onStartEdit, onRemove }: DeckDetailProps) {
  if (!deck) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <ProfileArt spec={EMPTY_SLOT} cell={2 * PIXEL} label="An empty deck slot" />
        <p className="max-w-sm text-[15px] leading-snug text-ink-soft">
          No deck is chosen yet. Add your first deck: its commander, a nickname if you like, and a link to its list.
        </p>
      </div>
    );
  }

  const name = deckName(deck);
  return (
    <div className="min-w-0">
      {artWidth ? <CommanderArt card={deck.commander} artWidth={artWidth} className="mx-auto mb-4 block w-fit max-w-full" /> : null}
      <p className={LABEL}>Chosen deck</p>
      <h3 className="mt-1 break-words font-display text-3xl leading-none md:text-4xl">{name}</h3>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-snug">
        <ManaPips colors={deck.commander.colorIdentity} />
        <CommanderName card={deck.commander} className="min-w-0" />
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {deck.link ? (
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <a href={deck.link} target="_blank" rel="noopener noreferrer">
              <Glyph name="links" />
              Open deck link
            </a>
          </Button>
        ) : null}
        <QuietAction onClick={onStartEdit} disabled={busy !== null}>
          Edit<span className="sr-only"> {name}</span>
        </QuietAction>
        <QuietAction onClick={onRemove} disabled={busy !== null}>
          {busy === deck.id ? "Removing…" : "Remove"}
          <span className="sr-only"> {name}</span>
        </QuietAction>
      </div>
    </div>
  );
}

type DeckFormProps = {
  mode: "add" | "edit";
  /** The deck being changed, for the edit mode. */
  deck?: AccountDeck;
  busy: boolean;
  errors: DeckErrors;
  onSubmit: (body: SaveAccountDeckRequest | UpdateAccountDeckRequest) => Promise<void>;
  onCancel: () => void;
};

function DeckForm({ mode, deck, busy, errors, onSubmit, onCancel }: DeckFormProps) {
  const id = useId();
  const [commander, setCommander] = useState<CommanderCard | null>(null);
  const [nickname, setNickname] = useState(deck?.nickname ?? "");
  const [link, setLink] = useState(deck?.link ?? "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const parts = { nickname: nickname.trim() || null, link: link.trim() || null };
    if (mode === "add") {
      if (!commander) return;
      await onSubmit({ commanderCardId: commander.id, ...parts });
    } else {
      await onSubmit(parts);
    }
  }

  return (
    <form onSubmit={submit} noValidate className={cn("space-y-3 border-2 border-border p-3 md:p-4", mode === "add" && "mt-4")}>
      {mode === "add" ? (
        <>
          <CommanderSearch id={`${id}-commander`} label="Commander" autoFocus onSelect={(card) => setCommander(card)} />
          {commander ? (
            <p className="flex flex-wrap items-center gap-x-2 text-[15px] leading-snug">
              <ManaPips colors={commander.colorIdentity} />
              <span className="min-w-0 break-words text-ink-soft">{commander.name}</span>
              {commander.manaCost ? <ManaCost cost={commander.manaCost} size={14} /> : null}
            </p>
          ) : null}
          {errors.fields.commanderCardId ? <p className={FIELD_ERROR}>{errors.fields.commanderCardId}</p> : null}
        </>
      ) : null}

      <div>
        <label htmlFor={`${id}-nickname`} className={LABEL}>
          Nickname <span className="font-normal normal-case tracking-normal text-ink-faint">(optional)</span>
        </label>
        <input
          id={`${id}-nickname`}
          type="text"
          value={nickname}
          maxLength={LIMITS.deckNickname}
          placeholder={commander?.name ?? deck?.commander.name ?? "Roku goad"}
          autoComplete="off"
          onChange={(event) => setNickname(event.target.value)}
          aria-invalid={Boolean(errors.fields.nickname)}
          aria-describedby={errors.fields.nickname ? `${id}-nickname-error` : undefined}
          className={cn(FIELD, "mt-1", errors.fields.nickname && "border-destructive")}
        />
        {errors.fields.nickname ? (
          <p id={`${id}-nickname-error`} className={cn(FIELD_ERROR, "mt-1")}>
            {errors.fields.nickname}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor={`${id}-link`} className={LABEL}>
          Link <span className="font-normal normal-case tracking-normal text-ink-faint">(optional: a deck list, a video or a primer)</span>
        </label>
        <input
          id={`${id}-link`}
          type="url"
          inputMode="url"
          value={link}
          maxLength={LIMITS.deckLink}
          placeholder="https://"
          autoComplete="off"
          onChange={(event) => setLink(event.target.value)}
          aria-invalid={Boolean(errors.fields.link)}
          aria-describedby={errors.fields.link ? `${id}-link-error` : undefined}
          className={cn(FIELD, "mt-1", errors.fields.link && "border-destructive")}
        />
        {errors.fields.link ? (
          <p id={`${id}-link-error`} className={cn(FIELD_ERROR, "mt-1")}>
            {errors.fields.link}
          </p>
        ) : null}
      </div>

      {errors.form ? (
        <p role="alert" className={FIELD_ERROR}>
          {errors.form}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" disabled={busy || (mode === "add" && !commander)}>
          {busy ? "Saving…" : mode === "add" ? "Add deck" : "Save deck"}
        </Button>
        <Button type="button" variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/* The Roster                                                                             */

type RosterProps = {
  decks: readonly AccountDeck[];
  chosen: AccountDeck | null;
  tiles: TileRefs;
  animate: boolean;
  atLimit: boolean;
  onAdd: () => void;
  onChoose: (id: string) => void;
  /** The arrow keys, which move the choice through the tiles; it is bound to the tiles alone, so a form's fields keep their own keys. */
  onChooseKey: (event: KeyboardEvent<HTMLElement>) => void;
  /** The chosen deck's detail; the board passes the width of the art it has room for above it, or null for none. */
  detail: (artWidth: number | null) => ReactNode;
};

/** One deck as a tile: its commander's art in a frame of its colors, its name under it. The chosen tile is framed in gold and wears the cursor. */
function DeckTile({
  deck,
  artWidth,
  chosen,
  animate,
  tiles,
  onSelect,
  className,
}: {
  deck: AccountDeck;
  artWidth: number;
  chosen: boolean;
  animate: boolean;
  tiles: TileRefs;
  onSelect: () => void;
  className?: string;
}) {
  const name = deckName(deck);
  return (
    <button
      ref={(element) => {
        if (element) tiles.current.set(deck.id, element);
        else tiles.current.delete(deck.id);
      }}
      type="button"
      aria-pressed={chosen}
      tabIndex={chosen ? 0 : -1}
      onClick={onSelect}
      title={name}
      className={cn(
        "relative block border-2 p-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        chosen
          ? "border-(--pod-accent) bg-(--pod-accent-soft) outline-2 -outline-offset-2 outline-(--pixel-ink)"
          : "border-transparent hover:border-border",
        className,
      )}
    >
      {chosen ? (
        <span
          aria-hidden="true"
          className={cn("absolute -top-1 -left-1 size-2 bg-(--pod-accent) outline-2 outline-(--pixel-ink)", animate && "animate-blink")}
        />
      ) : null}
      <CommanderArt card={deck.commander} artWidth={artWidth} className="max-w-full" />
      <span className={cn("mt-1 block truncate text-[15px] leading-tight", chosen ? "font-bold text-foreground" : "text-ink-soft")}>{name}</span>
      <span className="sr-only">{chosen ? ", chosen" : ""}</span>
    </button>
  );
}

/** The empty slot: the back of a card with a gold cross, which opens the form that adds a deck. */
function EmptyTile({ artWidth, onAdd }: { artWidth: number; onAdd: () => void }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      className="flex flex-col items-center justify-center gap-2 self-start border-2 border-border bg-background p-1 text-center hover:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      style={{ width: Math.max(artWidth + ART_FRAME, 96), minHeight: artBoxHeight(artWidth) + ART_FRAME }}
    >
      <ProfileArt spec={EMPTY_SLOT} cell={2 * PIXEL} label="An empty deck slot" />
      <span className={cn(LABEL, "whitespace-nowrap")}>Add a deck</span>
    </button>
  );
}

/** The Roster: every deck a tile in a grid, and the chosen one large in a panel at the side. */
function Roster({ decks, chosen, tiles, animate, atLimit, onAdd, onChoose, onChooseKey, detail }: RosterProps) {
  const [panelRef, panelWidth] = useElementWidth<HTMLDivElement>();
  // The chosen deck's art fills its panel, in whole pixels.
  const artWidth = evenPixels(Math.max(96, Math.min(400, panelWidth - 32)));

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:items-start">
      <div className="min-w-0">
        <div
          role="group"
          aria-label="Your decks"
          onKeyDown={onChooseKey}
          className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3"
        >
          {decks.map((deck) => (
            <DeckTile
              key={deck.id}
              deck={deck}
              artWidth={96}
              chosen={deck.id === chosen?.id}
              animate={animate}
              tiles={tiles}
              onSelect={() => onChoose(deck.id)}
            />
          ))}
          {!atLimit ? <EmptyTile artWidth={96} onAdd={onAdd} /> : null}
        </div>
      </div>
      <div ref={panelRef} className="min-w-0 border-2 border-border p-3 md:p-4">
        {detail(panelWidth > 0 ? artWidth : null)}
      </div>
    </div>
  );
}
