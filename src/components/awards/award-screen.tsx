import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PlayerSummary, TrophyAwardEvent } from "@shared/api";

import { Button } from "@/components/ui/button";
import { armAudio, playTrophyJingle } from "@/lib/sound";
import { awardAnnouncement, buildAwardCards, formatPoints } from "@/lib/awards/program";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import { AwardStyles } from "./award-styles";
import { BadgeFx, SceneStage } from "./scene-stage";
import { SoundToggle } from "./sound-toggle";
import { TrophyBadge } from "./trophy-badge";

/**
 * The award screen: after a game is saved, each trophy it earned is played on a
 * full-screen arcade stage, one at a time. A tap, click or key moves on, and the
 * visitor can skip the rest at any point.
 */
export function AwardScreen({
  awards,
  players,
  onDone,
  finishLabel,
}: {
  /** The trophies to play, in order. */
  awards: TrophyAwardEvent[];
  /** The pod's roster, to name the player who earned a trophy. */
  players: PlayerSummary[];
  /**
   * Called when the last trophy has played or the visitor skips. The reason
   * tells the two apart, so a screen that follows the last award only follows
   * a show that was watched to the end.
   */
  onDone: (reason: "finished" | "skipped") => void;
  /** What the last award's button says, when something follows the show. */
  finishLabel?: string;
}) {
  const cards = useMemo(() => buildAwardCards(awards, players), [awards, players]);
  const [index, setIndex] = useState(0);
  const reduced = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const playedRef = useRef<string | null>(null);

  const total = cards.length;
  const card = cards[index];
  const last = index >= total - 1;

  const advance = useCallback(() => {
    if (index + 1 >= total) {
      onDone("finished");
      return;
    }
    setIndex(index + 1);
  }, [index, total, onDone]);

  // Sound starts on the first interaction the browser allows.
  useEffect(() => {
    armAudio();
  }, []);

  // Keys move the show along, and Escape skips the rest. The listener exists
  // only while an award is on screen, so the page keeps its own keys otherwise.
  useEffect(() => {
    if (!card) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onDone("skipped");
        return;
      }
      if (event.key === "Tab") {
        // Keep the keyboard inside the show.
        const root = rootRef.current;
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        if (focusables.length === 0) return;
        const firstFocusable = focusables[0]!;
        const lastFocusable = focusables[focusables.length - 1]!;
        const active = document.activeElement;
        if (event.shiftKey) {
          if (
            active === firstFocusable ||
            active === dialogRef.current ||
            !active ||
            !root.contains(active)
          ) {
            event.preventDefault();
            lastFocusable.focus();
          }
        } else if (active === lastFocusable || !active || !root.contains(active)) {
          event.preventDefault();
          firstFocusable.focus();
        }
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "PageDown") {
        event.preventDefault();
        advance();
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("button, a, input, select, textarea")) return;
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, card, onDone]);

  // One jingle per award. The ref keeps StrictMode's second mount silent.
  useEffect(() => {
    if (!card) return;
    if (playedRef.current === card.id) return;
    playedRef.current = card.id;
    playTrophyJingle(card.trophyId, card.tier);
  }, [card]);

  useEffect(() => {
    if (!card) return;
    dialogRef.current?.focus({ preventScroll: true });
  }, [card]);

  if (!card) return null;

  return (
    <div className="aw-root" ref={rootRef} onClick={advance}>
      <AwardStyles />

      <svg className="aw-grid" aria-hidden="true">
        <defs>
          <pattern id="aw-cell-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="#15151d" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#aw-cell-grid)" />
      </svg>

      {card.scene.kind === "boss" && (
        <span
          key={`boss-flash-${card.id}`}
          aria-hidden="true"
          className="aw-boss-flash"
          style={{ background: card.badge.palette.accent }}
        />
      )}

      <header className="relative z-10 flex items-start justify-between gap-3 px-4 pt-4 md:px-6 md:pt-5">
        <p className="pt-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
          <span className="sm:hidden">Trophy</span>
          <span className="hidden sm:inline">Trophy earned</span>
        </p>
        <div className="flex items-center gap-2">
          <SoundToggle className="h-10 w-10" />
          <Button
            type="button"
            variant="pixel-outline"
            className="h-10 px-2 text-[13px] sm:px-3"
            onClick={(event) => {
              event.stopPropagation();
              onDone("skipped");
            }}
          >
            Skip all
          </Button>
        </div>
      </header>

      <main
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="award-title"
        aria-describedby="award-meta"
        tabIndex={-1}
        className="aw-stage outline-none"
      >
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {awardAnnouncement(card, index, total)}
        </p>

        <SceneStage scene={card.scene} palette={card.badge.palette} reduced={reduced}>
          <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
            {card.categoryLabel}
          </p>
          <div className="aw-badge-stage">
            <div className="aw-fx-badge" aria-hidden="true">
              <BadgeFx scene={card.scene} palette={card.badge.palette} />
            </div>
            <TrophyBadge trophyId={card.trophyId} tier={card.tier} className="aw-badge" />
          </div>
          {card.scene.kind === "pedestal" && <span className="aw-plinth" aria-hidden="true" />}
          <div className="aw-copy">
            <h1
              id="award-title"
              className="max-w-full break-words px-2 font-display text-[40px] leading-none md:text-[64px]"
            >
              {card.name}
            </h1>
            <p id="award-meta" className="mt-2 text-base text-ink-soft md:text-lg">
              {card.tierLabel}
              {card.tierCount > 1 ? ` · Step ${card.tier + 1} of ${card.tierCount}` : ""}
            </p>
            <p className="mt-1 font-display text-[32px] leading-none md:text-[44px]">
              {formatPoints(card.points)}
              <span className="ml-1.5 align-middle text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
                points
              </span>
            </p>
            {card.playerName && (
              <p className="mt-2 text-base text-ink-soft">
                Earned by <span className="font-bold text-foreground">{card.playerName}</span>
              </p>
            )}
            {card.fromArchive && (
              <p className="mx-auto mt-3 w-fit border-2 border-border px-2 py-1 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
                From the archive
              </p>
            )}
          </div>
        </SceneStage>
      </main>

      <footer className="relative z-10 flex flex-col items-center gap-2.5 px-4 pb-5 pt-1 text-center md:pb-7">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {cards.slice(0, 10).map((entry, cell) => (
            <span
              key={entry.id}
              className={cn(
                "block h-2 w-2 border-2",
                cell <= index ? "border-foreground bg-foreground" : "border-border bg-transparent",
              )}
            />
          ))}
          {total > 10 && <span className="text-[13px] text-ink-faint">+{total - 10}</span>}
        </div>
        <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
          Trophy {index + 1} of {total}
        </p>
        <Button
          type="button"
          variant="pixel"
          className="h-11 px-6 md:h-10"
          onClick={(event) => {
            event.stopPropagation();
            advance();
          }}
        >
          {last ? (finishLabel ?? "Finish") : "Next trophy"}
        </Button>
        <p className="text-[13px] text-ink-faint">Tap, click or press Enter for the next trophy.</p>
      </footer>
    </div>
  );
}
