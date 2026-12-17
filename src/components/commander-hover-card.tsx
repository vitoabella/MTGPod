import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefCallback } from "react";

import { ManaCost } from "@/components/mana-cost";
import { ScryfallCredit } from "@/components/scryfall-credit";
import { scryfallCardUrl } from "@/lib/commander-link";
import { cn } from "@/lib/utils";
import type { CommanderCard } from "@shared/api";

/** The card's own distance from the name that opens it. */
const GAP = 8;
/** The margin the card keeps from the window's edge. */
const EDGE = 8;

type Placement = {
  /** The card opened above its name because there was no room below. */
  above: boolean;
  /** How far the card shifts sideways to stay in the window. */
  shiftX: number;
};

/**
 * The square card a commander's name opens: Scryfall's picture of the whole
 * card at its own size, then the card's name, its set, its type line and its
 * mana cost. A card cached without a Scryfall address keeps its text and shows
 * no link.
 */
export function CommanderCardPanel({ card, className }: { card: CommanderCard; className?: string }) {
  const url = scryfallCardUrl(card);

  return (
    <span
      className={cn(
        "block w-max max-w-[18rem] border-2 border-foreground bg-card p-2 text-left text-[13px] leading-snug text-foreground",
        className,
      )}
    >
      {card.imageUrl ? (
        // Scryfall's small picture of the whole card, at the size Scryfall serves it.
        <img
          src={card.imageUrl}
          alt={`Card image of ${card.name}`}
          width={146}
          height={204}
          decoding="async"
          className="mb-2 block h-auto w-auto"
        />
      ) : null}
      <span className="block text-[15px] font-bold leading-snug">{card.name}</span>
      {card.setName ? <span className="mt-0.5 block text-ink-soft">{card.setName}</span> : null}
      {card.typeLine ? <span className="mt-0.5 block text-ink-soft">{card.typeLine}</span> : null}
      {card.manaCost ? (
        // Its own row: the cost is inline, and would otherwise share a line with the link below.
        <span className="mt-1 block">
          <ManaCost cost={card.manaCost} size={14} />
        </span>
      ) : null}
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block border-2 border-ink-soft px-2 py-1 text-[13px] font-bold uppercase tracking-[0.08em] text-foreground hover:border-foreground focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Open on Scryfall
        </a>
      ) : null}
      <ScryfallCredit className="mt-2" />
    </span>
  );
}

type CommanderNameProps = {
  card: CommanderCard;
  className?: string;
  nameClassName?: string;
  /**
   * False keeps the name out of the way of the control it sits inside, such as
   * an option in the commander search: pressing the name does not open Scryfall,
   * but the card still opens on hover and on keyboard focus, and the card's own
   * link is the way on. True by default.
   */
  link?: boolean;
  /**
   * What stands in place of the name and opens the card: a commander's framed
   * art. It is named with the card's name for screen readers.
   */
  children?: ReactNode;
  /** The classes of the trigger when it holds children rather than the name. */
  triggerClassName?: string;
};

/**
 * A commander's name wherever a card is known. Hovering it or moving keyboard
 * focus to it opens the card; with a mouse, pressing the name opens the card's
 * page on scryfall.com in a new tab. On a touch screen the first tap opens the
 * card, and the card's own "Open on Scryfall" link is the way on. Escape closes
 * the card and puts the focus back on the name.
 *
 * The name is a link only when the card has a Scryfall address. A card cached
 * without one shows a name that is not a link.
 *
 * With `children`, the same behavior hangs on a picture of the commander (its
 * framed art) instead of its name.
 */
export function CommanderName({
  card,
  className,
  nameClassName,
  link = true,
  children,
  triggerClassName,
}: CommanderNameProps) {
  const panelId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const lastPointerType = useRef<string>("mouse");
  const [open, setOpen] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [placement, setPlacement] = useState<Placement>({ above: false, shiftX: 0 });
  const pageUrl = scryfallCardUrl(card);
  const url = link ? pageUrl : null;

  function close() {
    setOpen(false);
    setPlaced(false);
  }

  // Measure the card once it is drawn, then keep it inside the window: below the
  // name, or above it when the space below is short, and never off the side.
  useLayoutEffect(() => {
    if (!open) return;
    const wrapper = wrapperRef.current;
    const panel = panelRef.current;
    if (!wrapper || !panel) return;

    const name = wrapper.getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    // The page's own box is the width the card must stay inside, scrollbar and all.
    const view = document.documentElement;
    const above = view.clientHeight - name.bottom < box.height + GAP && name.top > box.height + GAP;
    let shiftX = Math.min(0, view.clientWidth - EDGE - (name.left + box.width));
    if (name.left + shiftX < EDGE) shiftX = EDGE - name.left;

    setPlacement((current) =>
      current.above === above && current.shiftX === shiftX ? current : { above, shiftX },
    );
    setPlaced(true);
  }, [open]);

  // A tap or a click anywhere else closes the card.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2";
  const nameClasses = cn(
    "min-w-0 break-words",
    url && "hover:underline hover:underline-offset-4 focus-visible:underline focus-visible:underline-offset-4",
    // A name with no page is only a card to look at; inside a control, the control keeps its own cursor.
    url || !link ? focusRing : "cursor-help",
    nameClassName,
  );

  const trigger: RefCallback<HTMLElement> = (node) => {
    triggerRef.current = node;
  };

  return (
    <span
      ref={wrapperRef}
      className={cn("relative inline-flex min-w-0", className)}
      onPointerDown={(event) => {
        lastPointerType.current = event.pointerType;
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !wrapperRef.current?.contains(document.activeElement)) close();
      }}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={(event) => {
        if (!wrapperRef.current?.contains(event.relatedTarget as Node | null)) close();
      }}
      onClickCapture={(event) => {
        // A mouse press on the name opens Scryfall; a finger's first tap opens the card.
        if (open || lastPointerType.current === "mouse") return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(true);
      }}
      onKeyDownCapture={(event) => {
        if (event.key !== "Escape" || !open) return;
        // The card is the closest thing to the focus, so Escape closes only it,
        // not a dialog the name sits in.
        event.preventDefault();
        event.stopPropagation();
        close();
        triggerRef.current?.focus();
      }}
    >
      {url ? (
        <a
          ref={trigger}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby={open ? panelId : undefined}
          aria-label={children ? card.name : undefined}
          className={children ? cn("block", triggerClassName) : nameClasses}
        >
          {children ?? card.name}
        </a>
      ) : (
        <span
          ref={trigger}
          // A name that is not a link is still reachable, so the card opens by keyboard.
          tabIndex={link ? undefined : 0}
          aria-describedby={open ? panelId : undefined}
          aria-label={children ? card.name : undefined}
          className={children ? cn("block", triggerClassName) : nameClasses}
        >
          {children ?? card.name}
        </span>
      )}

      {open ? (
        <span
          ref={panelRef}
          id={panelId}
          role="dialog"
          data-commander-card=""
          aria-label={`Card details for ${card.name}`}
          style={{ left: placement.shiftX }}
          onClick={(event) => event.stopPropagation()}
          className={cn(
            "absolute z-40",
            placement.above ? "bottom-full mb-2" : "top-full mt-2",
            placed ? "visible" : "invisible",
          )}
        >
          <CommanderCardPanel card={card} />
        </span>
      ) : null}
    </span>
  );
}
