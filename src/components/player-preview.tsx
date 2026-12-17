import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";

import { TrophyBadge } from "@/components/awards/trophy-badge";
import { CommanderLabel } from "@/components/commander-label";
import { LevelTag } from "@/components/level-tag";
import { RateBar } from "@/components/rate-bar";
import { Button } from "@/components/ui/button";
import { messageForError } from "@/lib/api";
import { buildPlayerPreview } from "@/lib/player-preview-data";
import { accentStyle, resolveAccent } from "@/lib/pod-skin";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent, PodTrophiesResponse } from "@shared/api";
import type { PlayerOverview } from "@shared/stats";

type PreviewReason = "hover" | "focus" | "click";

type ActivePreview = {
  playerId: string;
  anchor: HTMLElement;
  locked: boolean;
  reason: PreviewReason;
};

type PreviewRecord =
  | { playerId: string; status: "loading"; overview: null; error: "" }
  | { playerId: string; status: "ready"; overview: PlayerOverview; error: "" }
  | { playerId: string; status: "error"; overview: null; error: string };

type PlayerPreviewContextValue = {
  players: readonly PlayerSummary[];
  trophies: PodTrophiesResponse | null;
  podAccent: PodAccent;
  playerHref: (playerId: string) => string;
  onShowOnlyGames?: (playerId: string) => void;
  active: ActivePreview | null;
  preview: PreviewRecord | null;
  open: (playerId: string, anchor: HTMLElement, reason: PreviewReason) => void;
  cancelClose: () => void;
  scheduleClose: () => void;
  close: () => void;
  /** Closes and gives focus back to the trigger without reopening the preview. */
  closeAndFocus: (anchor: HTMLElement) => void;
  /** True just after a preview returned focus to its trigger, so that focus does not reopen it. */
  isFocusSuppressed: () => boolean;
};

const PlayerPreviewContext = createContext<PlayerPreviewContextValue | null>(null);

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

type PlayerPreviewProviderProps = {
  cacheKey: string;
  players: readonly PlayerSummary[];
  trophies: PodTrophiesResponse | null;
  /** The pod's accent, used by a player who has not chosen one of their own. */
  podAccent: PodAccent;
  playerHref: (playerId: string) => string;
  loadOverview: (playerId: string) => Promise<PlayerOverview>;
  onShowOnlyGames?: (playerId: string) => void;
  children: ReactNode;
};

/** Keeps one player preview, its cache and its close timers for the whole page. */
export function PlayerPreviewProvider({
  cacheKey,
  players,
  trophies,
  podAccent,
  playerHref,
  loadOverview,
  onShowOnlyGames,
  children,
}: PlayerPreviewProviderProps) {
  const [active, setActive] = useState<ActivePreview | null>(null);
  const [preview, setPreview] = useState<PreviewRecord | null>(null);
  const activeRef = useRef<ActivePreview | null>(null);
  const closeTimer = useRef<number | null>(null);
  const focusSuppressUntil = useRef(0);
  const cache = useRef(new Map<string, PlayerOverview>());
  const requests = useRef(new Map<string, Promise<PlayerOverview>>());

  const putActive = useCallback((next: ActivePreview | null) => {
    activeRef.current = next;
    setActive(next);
    if (next === null) setPreview(null);
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const cancelClose = useCallback(() => clearCloseTimer(), [clearCloseTimer]);

  const scheduleClose = useCallback(() => {
    if (activeRef.current?.locked) return;
    clearCloseTimer();
    closeTimer.current = window.setTimeout(() => putActive(null), 180);
  }, [clearCloseTimer, putActive]);

  const close = useCallback(() => {
    clearCloseTimer();
    putActive(null);
  }, [clearCloseTimer, putActive]);

  const closeAndFocus = useCallback(
    (anchor: HTMLElement) => {
      clearCloseTimer();
      putActive(null);
      focusSuppressUntil.current = performance.now() + 500;
      anchor.focus({ preventScroll: true });
    },
    [clearCloseTimer, putActive],
  );

  const isFocusSuppressed = useCallback(() => performance.now() < focusSuppressUntil.current, []);

  const open = useCallback(
    (playerId: string, anchor: HTMLElement, reason: PreviewReason) => {
      clearCloseTimer();
      const current = activeRef.current;
      if (current?.playerId === playerId && current.locked && reason !== "click") return;

      const next = { playerId, anchor, locked: reason === "click", reason } satisfies ActivePreview;
      putActive(next);

      const cached = cache.current.get(playerId);
      if (cached) {
        setPreview({ playerId, status: "ready", overview: cached, error: "" });
        return;
      }

      setPreview({ playerId, status: "loading", overview: null, error: "" });
      let request = requests.current.get(playerId);
      if (!request) {
        request = Promise.resolve()
          .then(() => loadOverview(playerId))
          .then((overview) => {
            cache.current.set(playerId, overview);
            return overview;
          })
          .finally(() => requests.current.delete(playerId));
        requests.current.set(playerId, request);
      }

      request.then(
        (overview) => {
          if (activeRef.current?.playerId === playerId) {
            setPreview({ playerId, status: "ready", overview, error: "" });
          }
        },
        (error) => {
          if (activeRef.current?.playerId === playerId) {
            setPreview({ playerId, status: "error", overview: null, error: messageForError(error) });
          }
        },
      );
    },
    [clearCloseTimer, loadOverview, putActive],
  );

  useEffect(() => {
    cache.current.clear();
    requests.current.clear();
    clearCloseTimer();
    activeRef.current = null;
    setActive(null);
    setPreview(null);
  }, [cacheKey, clearCloseTimer]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const current = activeRef.current;
      if (!current) return;
      event.preventDefault();
      if (current.reason === "click" || current.reason === "focus") {
        closeAndFocus(current.anchor);
      } else {
        clearCloseTimer();
        putActive(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeAndFocus, clearCloseTimer, putActive]);

  // A click outside a preview opened by click closes it. Hover previews close on their own.
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const current = activeRef.current;
      if (!current?.locked) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (current.anchor.contains(target)) return;
      if (document.getElementById("player-preview")?.contains(target)) return;
      clearCloseTimer();
      putActive(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [clearCloseTimer, putActive]);

  return (
    <PlayerPreviewContext.Provider
      value={{
        players,
        trophies,
        podAccent,
        playerHref,
        onShowOnlyGames,
        active,
        preview,
        open,
        cancelClose,
        scheduleClose,
        close,
        closeAndFocus,
        isFocusSuppressed,
      }}
    >
      {children}
    </PlayerPreviewContext.Provider>
  );
}

/** A player name that opens the preview on hover, focus or click. */
export function PlayerName({ playerId, className }: { playerId: string; className?: string }) {
  const context = useContext(PlayerPreviewContext);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const openTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
    },
    [],
  );

  if (!context) return <span className={className}>Unknown player</span>;
  const previewContext = context;
  const player = previewContext.players.find((candidate) => candidate.id === playerId);
  if (!player) return <span className={className}>Unknown player</span>;

  const activeHere = previewContext.active?.playerId === playerId && previewContext.active.anchor === buttonRef.current;

  function clearOpenTimer() {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
  }

  function scheduleOpen(reason: PreviewReason) {
    clearOpenTimer();
    openTimer.current = window.setTimeout(() => {
      if (buttonRef.current) previewContext.open(playerId, buttonRef.current, reason);
    }, 320);
  }

  function leave() {
    clearOpenTimer();
    previewContext.scheduleClose();
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={activeHere}
        aria-controls={activeHere ? "player-preview" : undefined}
        className={cn(className, "text-left hover:underline hover:underline-offset-4 focus-visible:underline")}
        onMouseEnter={() => scheduleOpen("hover")}
        onMouseLeave={leave}
        onFocus={() => {
          if (previewContext.isFocusSuppressed()) return;
          scheduleOpen("focus");
        }}
        onBlur={() => {
          clearOpenTimer();
          previewContext.scheduleClose();
        }}
        onClick={() => {
          clearOpenTimer();
          if (activeHere && previewContext.active?.locked) {
            previewContext.close();
            return;
          }
          previewContext.open(playerId, buttonRef.current!, "click");
        }}
      >
        {player.name}
      </button>
      {activeHere ? <PlayerPreviewPanel active={previewContext.active!} /> : null}
    </>
  );
}

function PlayerPreviewPanel({ active }: { active: ActivePreview }) {
  const context = useContext(PlayerPreviewContext);
  const panelRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  } | null>(null);

  const updatePlacement = useCallback(() => {
    const rect = active.anchor.getBoundingClientRect();
    const width = Math.min(352, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const above = spaceBelow < 280 && spaceAbove > spaceBelow;
    setPlacement({
      left,
      width,
      ...(above
        ? { bottom: window.innerHeight - rect.top + 8, maxHeight: Math.max(140, spaceAbove) }
        : { top: rect.bottom + 8, maxHeight: Math.max(140, spaceBelow) }),
    });
  }, [active.anchor]);

  useLayoutEffect(() => {
    updatePlacement();
  }, [updatePlacement]);

  useEffect(() => {
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [updatePlacement]);

  useEffect(() => {
    if (active.reason === "focus" || active.reason === "click") {
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [active.playerId, active.reason]);

  if (!context) return null;
  const player = context.players.find((candidate) => candidate.id === active.playerId);
  if (!player || typeof document === "undefined") return null;

  const record = context.preview?.playerId === active.playerId ? context.preview : null;
  const data = record?.status === "ready" ? buildPlayerPreview(player, record.overview, context.trophies) : null;

  const panel = (
    <div
      id="player-preview"
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${player.name} preview`}
      tabIndex={-1}
      style={{
        ...(placement ?? { left: 0, top: 0, width: 0, visibility: "hidden" as const }),
        ...accentStyle(resolveAccent(player.accent, context.podAccent)),
      }}
      className="fixed z-50 overflow-y-auto border-2 border-foreground bg-card p-3 text-card-foreground outline-none"
      onMouseEnter={context.cancelClose}
      onMouseLeave={context.scheduleClose}
      onFocus={context.cancelClose}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) context.scheduleClose();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={LABEL}>Player</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="break-words font-display text-3xl leading-none">{player.name}</p>
            <LevelTag progress={player.progress} />
            {player.claimed ? (
              <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft">
                Claimed
              </span>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={() => context.closeAndFocus(active.anchor)}
          className="min-h-8 border-2 border-border px-1.5 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground"
        >
          Close
        </button>
      </div>

      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
        <CommanderLabel
          card={player.commander}
          size={26}
          showManaCost
          className="min-w-0"
          nameClassName="text-ink-soft"
        />
      </p>

      {record?.status === "loading" ? (
        <p className="mt-3 text-[15px] text-ink-soft">Loading the record…</p>
      ) : record?.status === "error" ? (
        <p className="mt-3 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {record.error}
        </p>
      ) : data ? (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="border-2 border-border p-2">
              <p className={LABEL}>Games</p>
              <p className="mt-0.5 font-display text-3xl leading-none">{data.games}</p>
            </div>
            <div className="border-2 border-border p-2">
              <p className={LABEL}>Wins</p>
              <p className="mt-0.5 font-display text-3xl leading-none">{data.wins}</p>
            </div>
            <div className="border-2 border-border p-2">
              <p className={LABEL}>Win rate</p>
              <p className="mt-0.5 text-[15px] text-ink-soft">{Math.round(data.rate * 100)}%</p>
              <RateBar value={data.rate} className="mt-1" />
            </div>
          </div>

          <section aria-labelledby="preview-commanders" className="mt-3">
            <h3 id="preview-commanders" className={LABEL}>
              Most successful commanders
            </h3>
            {data.commanders.length === 0 ? (
              <p className="mt-1 text-[13px] text-ink-faint">No commanders recorded yet.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {data.commanders.map((line) => (
                  <li
                    key={line.commander.id}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft"
                  >
                    <CommanderLabel
                      card={line.commander}
                      size={22}
                      showPips
                      className="min-w-0 flex-1"
                      nameClassName="text-[15px] text-ink-soft"
                    />
                    <span className="text-ink-faint">
                      {line.wins} {line.wins === 1 ? "win" : "wins"} in {line.games}{" "}
                      {line.games === 1 ? "game" : "games"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="preview-trophies" className="mt-3 border-t-2 border-border pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="preview-trophies" className={LABEL}>
                Trophy points
              </h3>
              <span className="font-display text-2xl leading-none">{data.points.toLocaleString("en-US")}</span>
            </div>
            {data.trophies.length === 0 ? (
              <p className="mt-1 text-[13px] text-ink-faint">No player trophies yet.</p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {data.trophies.map((trophy) => (
                  <li
                    key={trophy.trophyId}
                    title={`${trophy.definition.name} · ${trophy.tierLabel}`}
                    className="flex items-center gap-1.5 border-2 border-border px-1.5 py-0.5 text-[13px] text-ink-soft"
                  >
                    <TrophyBadge trophyId={trophy.trophyId} tier={trophy.tier} size={16} />
                    <span className="max-w-[11rem] truncate">{trophy.definition.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}

      <div className="sticky bottom-0 -mx-3 -mb-3 mt-3 flex flex-wrap gap-2 border-t-2 border-border bg-card px-3 pb-3 pt-3">
        <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
          <Link to={context.playerHref(player.id)} onClick={context.close}>
            Open player page
          </Link>
        </Button>
        {context.onShowOnlyGames && data ? (
          <Button
            variant="pixel-outline"
            size="lg"
            className="h-11 px-3 md:h-10"
            onClick={() => {
              context.onShowOnlyGames?.(player.id);
              context.close();
            }}
          >
            Show only {player.name}&rsquo;s games
          </Button>
        ) : null}
      </div>
    </div>
  );

  return createPortal(panel, document.body);
}
