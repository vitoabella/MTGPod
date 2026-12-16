import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

import { CommanderSprite } from "@/components/commander-sprite";
import { SetIcon } from "@/components/icons/set-icon";
import { ManaCost } from "@/components/mana-cost";
import { ManaPips } from "@/components/mana-pips";
import { api, messageForError } from "@/lib/api";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { LIMITS, type CommanderCard } from "@shared/api";

export const SCRYFALL_CREDIT = "Card images © Wizards of the Coast, LLC. Data provided by Scryfall.";

/** The required line wherever card images appear, in the same screen as the images. */
export function ScryfallCredit({ className }: { className?: string }) {
  return <p className={cn("text-[13px] leading-snug text-ink-faint", className)}>{SCRYFALL_CREDIT}</p>;
}

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const MIN_QUERY = 2;

type CommanderSearchProps = {
  id: string;
  label?: string;
  onSelect: (card: CommanderCard) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  hint?: string;
};

/**
 * Type-ahead over the API's commander search. Keystrokes settle for 250ms, only
 * one request is ever in flight (a newer query aborts the older one), and the
 * list works from the keyboard: arrows move, Enter picks, Escape closes.
 */
export function CommanderSearch({
  id,
  label = "Search commanders",
  onSelect,
  autoFocus = false,
  disabled = false,
  hint,
}: CommanderSearchProps) {
  const reducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CommanderCard[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);

  const requestRef = useRef<{ controller: AbortController } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = `${id}-listbox`;
  const optionId = (index: number) => `${id}-option-${index}`;

  const runSearch = useCallback((raw: string) => {
    requestRef.current?.controller.abort();
    requestRef.current = null;

    const trimmed = raw.trim().slice(0, LIMITS.commanderQuery);
    if (trimmed.length < MIN_QUERY) {
      setStatus("idle");
      setResults([]);
      setErrorMessage("");
      return;
    }

    const controller = new AbortController();
    requestRef.current = { controller };
    setStatus("loading");

    api
      .searchCommanders(trimmed, controller.signal)
      .then((cards) => {
        if (requestRef.current?.controller !== controller) return;
        requestRef.current = null;
        setResults(cards);
        setStatus("ready");
        setErrorMessage("");
        setActive(cards.length > 0 ? 0 : -1);
        setOpen(true);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (requestRef.current?.controller !== controller) return;
        requestRef.current = null;
        setResults([]);
        setStatus("error");
        setActive(-1);
        setErrorMessage(messageForError(error));
      });
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    // A query change cancels anything in flight, so no stale list can land.
    requestRef.current?.controller.abort();
    requestRef.current = null;

    if (trimmed.length < MIN_QUERY) {
      setStatus("idle");
      setResults([]);
      setErrorMessage("");
      setOpen(false);
      return;
    }

    setOpen(true);
    const timer = window.setTimeout(() => runSearch(trimmed), 250);
    return () => window.clearTimeout(timer);
  }, [query, runSearch]);

  useEffect(() => () => requestRef.current?.controller.abort(), []);

  // Bring the search panel itself into the window when results open, so the list
  // is not left hanging below the dialog's visible area.
  useEffect(() => {
    if (!open) return;
    rootRef.current?.scrollIntoView({ block: "nearest" });
  }, [open, status, results.length]);

  // Keyboard focus moves down the list; keep the highlighted option in the list's
  // own scroll window (and, when needed, in the dialog's).
  useEffect(() => {
    if (!open || active < 0) return;
    const option = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    option?.scrollIntoView({ block: "nearest" });
  }, [active, open, results.length]);

  function choose(card: CommanderCard) {
    onSelect(card);
    setQuery("");
    setResults([]);
    setStatus("idle");
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
      return;
    }

    if (results.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((current) => (current - 1 + results.length) % results.length);
    } else if (event.key === "Enter" && open && active >= 0) {
      const card = results[active];
      if (card) {
        event.preventDefault();
        choose(card);
      }
    }
  }

  const showList = open && (status === "loading" || status === "ready" || status === "error");

  return (
    <div
      ref={rootRef}
      className="space-y-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        aria-describedby={hint ? `${id}-hint` : undefined}
        autoComplete="off"
        spellCheck={false}
        maxLength={LIMITS.commanderQuery}
        autoFocus={autoFocus}
        disabled={disabled}
        value={query}
        placeholder="Start typing a commander"
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => {
          if (status !== "idle") setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className="h-11 w-full border-2 border-border bg-background px-2 text-base text-foreground placeholder:text-ink-faint focus-visible:border-foreground md:h-10"
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-[13px] leading-snug text-ink-faint">
          {hint}
        </p>
      ) : null}

      {showList ? (
        <div className="border-2 border-border bg-background">
          {/* Politely announce the count; the options themselves are read on demand. */}
          <p role="status" className="border-b border-border px-2 py-1.5 text-[13px] text-ink-soft">
            {status === "loading" ? "Searching Scryfall…" : null}
            {status === "ready" && results.length === 0 ? `No commander matches “${query.trim()}”.` : null}
            {status === "ready" && results.length > 0
              ? `${results.length} ${results.length === 1 ? "commander" : "commanders"}`
              : null}
            {status === "error" ? "Commander search is unavailable." : null}
          </p>

          {status === "ready" && results.length > 0 ? (
            <ScryfallCredit className="border-b border-border px-2 py-1.5" />
          ) : null}

          {status === "error" ? (
            <div className="px-2 py-2">
              <p className="text-[15px] text-ink-soft">{errorMessage}</p>
              <button
                type="button"
                onClick={() => runSearch(query)}
                className="mt-2 min-h-11 border-2 border-ink-soft px-3 text-[13px] font-bold uppercase tracking-[0.08em] hover:border-foreground md:min-h-10"
              >
                Try again
              </button>
            </div>
          ) : null}

          {results.length > 0 ? (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label="Commander search results"
              className="max-h-[min(18rem,32dvh)] overflow-y-auto overscroll-contain"
            >
              {results.map((card, index) => (
                <li
                  key={card.id}
                  id={optionId(index)}
                  role="option"
                  data-index={index}
                  aria-selected={index === active}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(card)}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 border-b border-border px-2 py-2 last:border-b-0",
                    index === active && "bg-accent",
                  )}
                >
                  <span className="flex shrink-0 items-start gap-1.5">
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={`Card image of ${card.name}`}
                        width={64}
                        height={89}
                        loading="lazy"
                        decoding="async"
                        className="block h-auto w-16 shrink-0"
                      />
                    ) : null}
                    <CommanderSprite card={card} size={36} animate={!reducedMotion} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-base font-bold leading-snug">
                      <span className="min-w-0 break-words">{card.name}</span>
                      {card.setCode ? (
                        <SetIcon
                          setCode={card.setCode}
                          label={card.setName ?? card.setCode}
                          size={14}
                          className="shrink-0 text-ink-faint"
                        />
                      ) : null}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
                      <ManaPips colors={card.colorIdentity} />
                      {card.manaCost ? <ManaCost cost={card.manaCost} size={16} /> : null}
                    </span>
                    {card.typeLine ? (
                      <span className="mt-0.5 block text-[13px] leading-snug text-ink-faint">{card.typeLine}</span>
                    ) : null}
                    {card.artist ? (
                      <span className="mt-0.5 block text-[13px] leading-snug text-ink-faint">Art by {card.artist}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
