import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import type { LeaderboardEntry } from "@shared/api";
import { podTierByNumber } from "@shared/pod-tier";

import { Button } from "@/components/ui/button";
import {
  climbAnnouncement,
  climbHeadline,
  climbScopeText,
  climbSteps,
  climbWindow,
  debutWindow,
  ladderRungs,
  promotionMeta,
} from "@/lib/awards/climb";
import type { BoardMovement } from "@/lib/board-movement";
import { ordinal } from "@/lib/pod-record-view";
import { armAudio, playClimbStep, playPromotionJingle, playSaveChime } from "@/lib/sound";
import { seasonLabel } from "@/lib/season-view";
import { useReducedMotion } from "@/lib/use-reduced-motion";

import { ClimbStyles } from "./climb-styles";
import { SoundToggle } from "./sound-toggle";

type Phase =
  /** The board is still being read. */
  | "waiting"
  /** The rows arrive and the pod steps up. */
  | "climb"
  /** The pod has reached its place. */
  | "landed"
  /** A promotion's board window steps out to make room for the ladder. */
  | "board-out"
  /** The ladder's rungs light and the climber rises. */
  | "ladder"
  /** The new tier's banner rises. */
  | "banner"
  /** The final composition; one more move closes the screen. */
  | "done";

function custom(values: Record<string, string | number>): CSSProperties {
  return values as unknown as CSSProperties;
}

/** The banner's cells: wider in the middle, as a banner is. */
const BANNER_BARS = Array.from({ length: 7 }, (_, index) => Math.round(46 + Math.sin(((index + 1) / 8) * Math.PI) * 48));

/**
 * The climb screen: after the last award, the board of pods takes the stage
 * and the pod that just saved a game steps up past the pods it overtook, one
 * slot at a time, in whole steps. A promotion follows with the tier ladder
 * and the new tier's banner; a debut lands the pod on the board for the first
 * time. A tap, click or key moves the show on, and Escape returns to the
 * board at once.
 */
export function ClimbScreen({
  movement,
  board,
  onDone,
}: {
  movement: BoardMovement;
  /** The board as it stands now, or null while it is still being read. */
  board: readonly LeaderboardEntry[] | null;
  /** Called when the show is over or is left early. */
  onDone: () => void;
}) {
  const reduced = useReducedMotion();
  const view = useMemo(
    () => (movement.kind === "debut" ? debutWindow(board, movement) : climbWindow(board, movement)),
    [board, movement],
  );
  const steps = useMemo(() => climbSteps(movement), [movement]);
  const rungs = useMemo(
    () => (movement.kind === "promotion" && movement.from ? ladderRungs(movement.from.tier, movement.to.tier) : []),
    [movement],
  );
  const seasonText = movement.seasonId ? seasonLabel(movement.seasonId) : "This season";
  const passedNames = useMemo(() => new Set(movement.passed.map((pod) => pod.name)), [movement]);

  const started = board !== null;
  const [phase, setPhase] = useState<Phase>(() => (started && reduced ? "done" : "waiting"));
  const [moverSlot, setMoverSlot] = useState(view.startSlot);
  /** How many of the rows the mover has passed have dropped into the slot it left. */
  const [shifted, setShifted] = useState(0);
  const [step, setStep] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Sound starts on the first interaction the browser allows.
  useEffect(() => {
    armAudio();
  }, []);

  // Focus the stage once the board has been read, so a key press moves the show on.
  useEffect(() => {
    if (started) dialogRef.current?.focus({ preventScroll: true });
  }, [started]);

  const { startSlot, endSlot } = view;
  const stepCount = steps.length;
  const kind = movement.kind;

  // The show's timeline. Under reduced motion it opens on the final frame.
  useEffect(() => {
    if (!started) return;
    // The window is only known once the board has been read, so the mover starts from where the board puts it.
    setMoverSlot(startSlot);
    setShifted(0);
    setStep(0);
    if (reduced) {
      setPhase("done");
      setMoverSlot(endSlot);
      setShifted(stepCount);
      setStep(stepCount);
      return;
    }

    setPhase("climb");
    const timers: number[] = [];
    const at = (ms: number, action: () => void) => {
      timers.push(window.setTimeout(action, ms));
    };

    if (kind === "debut") {
      at(620, () => {
        setPhase("landed");
        playPromotionJingle();
      });
      at(1300, () => setPhase("done"));
    } else {
      // Each place is two moves: the pod rises over the row above it, then that
      // row drops into the slot the pod has left, so two rows never share a slot.
      let time = 560;
      for (let place = 1; place <= stepCount; place += 1) {
        const reached = place;
        at(time, () => {
          // A long climb runs out of rows to pass before it runs out of places: the mover waits where it lands.
          setMoverSlot(Math.max(endSlot, startSlot - reached));
          setStep(reached);
          playClimbStep(reached);
        });
        at(time + 220, () => setShifted(reached));
        time += 440;
      }
      at(time + 80, () => {
        setPhase("landed");
        playSaveChime();
      });
      if (kind === "promotion") {
        at(time + 780, () => setPhase("board-out"));
        at(time + 1040, () => setPhase("ladder"));
        at(time + 1800, () => {
          setPhase("banner");
          playPromotionJingle();
        });
        at(time + 2600, () => setPhase("done"));
      } else {
        at(time + 440, () => setPhase("done"));
      }
    }

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [started, reduced, kind, stepCount, startSlot, endSlot]);

  const finish = useCallback(() => {
    setPhase("done");
    setMoverSlot(endSlot);
    setShifted(stepCount);
    setStep(stepCount);
  }, [endSlot, stepCount]);

  const advance = useCallback(() => {
    if (phase !== "done") {
      finish();
      return;
    }
    onDone();
  }, [phase, finish, onDone]);

  // Keys move the show along, and Escape leaves it. The listener exists only
  // while the screen is up, so the page keeps its own keys otherwise.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onDone();
        return;
      }
      if (event.key === "Tab") {
        const root = rootRef.current;
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'),
        ).filter((element) => element.getClientRects().length > 0);
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || active === dialogRef.current || !active || !root.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !active || !root.contains(active)) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowRight" || event.key === "ArrowDown") {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("button, a, input, select, textarea")) return;
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, onDone]);

  const showLadder = kind === "promotion" && (phase === "ladder" || phase === "banner" || phase === "done");
  const showBanner = kind === "promotion" && (phase === "banner" || phase === "done");
  const showBoard = !showLadder;
  const landed = phase !== "waiting" && phase !== "climb";
  const done = phase === "done";

  const tier = podTierByNumber(movement.to.tier);
  const ofPods = board?.length ?? 0;
  const headline = climbHeadline(movement);

  const metaText =
    kind === "debut"
      ? `${ordinal(movement.to.rank)}${ofPods > 0 ? ` of ${ofPods}` : ""} · Tier ${tier.tier} · ${tier.title}`
      : `Now ${ordinal(movement.to.rank)}${ofPods > 0 ? ` of ${ofPods}` : ""} · ${movement.to.points.toLocaleString("en-US")} pod points`;

  const screenLabel = kind === "promotion" ? "Promotion" : kind === "debut" ? "On the board" : "Rank up";
  const announcement = done ? climbAnnouncement(movement, ordinal) : "";

  return (
    <div className="cl-root" data-reduced={reduced ? "true" : "false"} ref={rootRef} onClick={advance}>
      <ClimbStyles />

      <svg className="cl-grid" aria-hidden="true">
        <defs>
          <pattern id="cl-cell-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="#15151d" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#cl-cell-grid)" />
      </svg>

      <header className="relative z-10 flex items-start justify-between gap-3 px-4 pt-4 md:px-6 md:pt-5">
        <p className="pt-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
          Pods · {screenLabel}
        </p>
        <SoundToggle className="h-10 w-10" />
      </header>

      <main
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="climb-title"
        aria-describedby="climb-meta"
        tabIndex={-1}
        className="cl-stage outline-none"
      >
        <div className="cl-scene">
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </p>

          {phase === "waiting" ? (
            <p className="cl-wait">
              <span aria-hidden="true" className="cl-dot" />
              Reading the board
            </p>
          ) : (
            <>
              <p className="cl-label">
                {showLadder ? `Promoted to Tier ${tier.tier} · ${climbScopeText(movement, seasonText)}` : climbScopeText(movement, seasonText)}
              </p>

              {showBoard ? (
                <>
                  {/* The headline keeps its room until the pod has landed. */}
                  {landed ? (
                    <h1 id="climb-title" className="cl-title">
                      {headline}
                    </h1>
                  ) : (
                    <h1 id="climb-title" className="cl-title" data-shown="false" aria-hidden="true">
                      {headline}
                    </h1>
                  )}

                  <div className="cl-board" data-leaving={phase === "board-out" ? "true" : "false"} style={custom({ "--count": view.rows.length })}>
                    {view.rows.map((row, index) => {
                      // The mover takes the slot above it; once it has cleared that
                      // slot, the row it passed drops into the mover's old slot.
                      const clearedSlot = Math.max(endSlot, startSlot - shifted);
                      const slot = index === startSlot ? moverSlot : index < startSlot ? index + (index >= clearedSlot ? 1 : 0) : index;
                      if (row.kind === "more") {
                        return (
                          <div key={row.key} className="cl-row" style={custom({ "--slot": slot, "--enter": index })}>
                            <div className="cl-inner cl-more">
                              +{row.count} more {row.count === 1 ? "pod" : "pods"} passed
                            </div>
                          </div>
                        );
                      }
                      const reached = step > 0 ? steps[step - 1] : null;
                      // A pod the mover passes shows its old rank until the mover has gone past it.
                      const overtaken = passedNames.has(row.name) && slot <= index;
                      return (
                        <div
                          key={row.key}
                          className="cl-row"
                          data-mover={row.mover ? "true" : "false"}
                          data-landed={row.mover && landed ? "true" : "false"}
                          style={custom({
                            "--slot": slot,
                            "--enter": row.mover && kind === "debut" ? view.rows.length + 2 : index,
                          })}
                        >
                          <div className="cl-inner">
                            <span className="cl-rank">{reached && row.mover ? reached.rank : row.rank - (overtaken ? 1 : 0)}</span>
                            <span className="cl-name">{row.name}</span>
                            {row.mover ? <span className="cl-you">Your pod</span> : null}
                            <span className="cl-points">
                              {(reached && row.mover ? reached.points : row.points).toLocaleString("en-US")}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {landed ? (
                    <p id="climb-meta" className="cl-meta">
                      {metaText}
                    </p>
                  ) : (
                    <p id="climb-meta" className="cl-meta" style={{ visibility: "hidden" }}>
                      {metaText}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="cl-ladder" aria-hidden="true">
                    {rungs.map((rung, index) => (
                      <span
                        key={index}
                        className="cl-rung"
                        data-gap={rung.gap ? "true" : "false"}
                        data-top={!rung.gap && index === rungs.length - 1 ? "true" : "false"}
                        style={custom({ "--i": index })}
                      />
                    ))}
                    <span className="cl-climber" style={custom({ "--at": showBanner ? rungs.length - 1 : 0 })} />
                  </div>
                  {showBanner ? (
                    <div className="cl-banner">
                      <div className="cl-spark-field" aria-hidden="true">
                        {Array.from({ length: 14 }, (_, index) => {
                          const angle = (index / 14) * Math.PI * 2 + 0.3;
                          return (
                            <span
                              key={index}
                              className="cl-spark"
                              style={custom({
                                "--dx": `${Math.round(Math.cos(angle) * (120 + (index % 3) * 40))}px`,
                                "--dy": `${Math.round(Math.sin(angle) * (40 + (index % 4) * 14))}px`,
                                "--delay": `${(index % 5) * 45}ms`,
                                "--size": `${6 + (index % 3) * 2}px`,
                              })}
                            />
                          );
                        })}
                      </div>
                      {BANNER_BARS.map((width, index) => (
                        <span key={index} className="cl-banner-bar" style={custom({ "--i": index, "--w": `${width}%` })} />
                      ))}
                    </div>
                  ) : null}
                  <h1
                    id="climb-title"
                    className={showBanner ? "cl-tier-name" : "cl-title"}
                    data-tone="gold"
                    data-shown={showBanner ? "true" : "false"}
                  >
                    {tier.title}
                  </h1>
                  <p id="climb-meta" className="cl-meta" style={showBanner ? undefined : { visibility: "hidden" }}>
                    {promotionMeta(movement)}
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="relative z-10 flex flex-col items-center gap-2.5 px-4 pb-5 pt-1 text-center md:pb-7">
        <Button
          type="button"
          variant="pixel"
          className="h-11 px-6 md:h-10"
          onClick={(event) => {
            event.stopPropagation();
            advance();
          }}
        >
          {done ? "See the board" : "Skip"}
        </Button>
        <p className="text-[13px] text-ink-faint">
          {done ? "Tap, click or press Enter to see the board." : "Tap, click or press Enter to skip ahead."}
        </p>
      </footer>
    </div>
  );
}
