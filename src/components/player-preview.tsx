import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";

import { PlayerCard, cardHeight, cardScaleFor, cardScaleForHeight } from "@/components/player-card";
import { PlayerFace } from "@/components/player-face";
import { Button } from "@/components/ui/button";
import { messageForError } from "@/lib/api";
import { accentStyle, resolveAccent } from "@/lib/pod-skin";
import { claimedPlayerCard, unclaimedPlayerCard } from "@/lib/player-card-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent, PodTrophiesResponse } from "@shared/api";
import { DEFAULT_POD_SKIN } from "@shared/api";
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

/** The pod's accent, for a portrait of a player who has chosen none of their own. */
export function usePodAccent(): PodAccent {
  return useContext(PlayerPreviewContext)?.podAccent ?? DEFAULT_POD_SKIN.accent;
}

/** The panel's padding on every side, which the card's box loses. */
const PANEL_PADDING = 12;

/** The panel around its card: the padding, the row of actions under the card and the air between them. */
const PANEL_CHROME = 2 * PANEL_PADDING + 12 + 2 + 12 + 40 + 12;

type PlayerPreviewProviderProps = {
  cacheKey: string;
  players: readonly PlayerSummary[];
  trophies: PodTrophiesResponse | null;
  /** The pod's accent, used by a player who has not chosen one of their own. */
  podAccent: PodAccent;
  playerHref: (playerId: string) => string;
  loadOverview: (playerId: string) => Promise<PlayerOverview>;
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

/** A player's name with their portrait, opening the preview on hover, focus or click. */
export function PlayerName({
  playerId,
  className,
  face = true,
}: {
  playerId: string;
  className?: string;
  /** False leaves the portrait out, for a name whose face already stands beside it. */
  face?: boolean;
}) {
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
  const accent = resolveAccent(player.accent, previewContext.podAccent);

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
        className={cn(
          "inline-flex max-w-full items-center gap-2 text-left hover:underline hover:underline-offset-4 focus-visible:underline",
          className,
        )}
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
        {face ? <PlayerFace player={player} accent={accent} /> : null}
        <span className="min-w-0 break-words">{player.name}</span>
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
    /** Pixels per cell of the card's art: the largest whose whole card fits the taller side. */
    scale: number;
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
    // The card takes the larger of the two sides, in the largest size that fits it.
    const scale = Math.min(
      cardScaleFor(width - 2 * PANEL_PADDING),
      cardScaleForHeight(Math.max(spaceBelow, spaceAbove) - PANEL_CHROME),
    );
    const needed = cardHeight(scale) + PANEL_CHROME;
    const above = spaceBelow < needed && spaceAbove > spaceBelow;
    setPlacement({
      left,
      width,
      scale,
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

  const player = context?.players.find((candidate) => candidate.id === active.playerId) ?? null;
  const record = context?.preview?.playerId === active.playerId ? context.preview : null;
  const accent = player ? resolveAccent(player.accent, context?.podAccent ?? DEFAULT_POD_SKIN.accent) : DEFAULT_POD_SKIN.accent;
  const trophies = context?.trophies ?? null;
  const claimed = useMemo(() => (player ? claimedPlayerCard(player, accent) : null), [player, accent]);
  const view = useMemo(() => {
    if (claimed) return claimed;
    if (!player) return null;
    // A name still to be claimed has a card drawn from what this pod alone knows about it.
    const earned =
      trophies?.awards.filter((award) => award.owner === "player" && award.playerId === player.id).length ?? 0;
    const points = trophies?.points.players[player.id] ?? 0;
    const overview = record?.status === "ready" ? record.overview : null;
    return unclaimedPlayerCard(
      player,
      overview ? { games: overview.games, wins: overview.wins, rate: overview.rate } : null,
      earned,
      points,
      accent,
    );
  }, [claimed, trophies, player, record, accent]);

  if (!context || !player || !view || typeof document === "undefined") return null;

  const panel = (
    <div
      id="player-preview"
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${player.name} preview`}
      tabIndex={-1}
      style={{
        ...(placement
          ? { left: placement.left, top: placement.top, bottom: placement.bottom, width: placement.width, maxHeight: placement.maxHeight }
          : { left: 0, top: 0, width: 0, visibility: "hidden" as const }),
        ...accentStyle(accent),
      }}
      className="fixed z-50 overflow-y-auto border-2 border-foreground bg-card p-3 text-card-foreground outline-none"
      onMouseEnter={context.cancelClose}
      onMouseLeave={context.scheduleClose}
      onFocus={context.cancelClose}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) context.scheduleClose();
      }}
    >
      <PlayerCard view={view} scale={placement?.scale ?? 5} className="mx-auto" />

      {record?.status === "loading" ? (
        <p role="status" className="mt-2 text-center text-[13px] text-ink-faint">
          Loading the record…
        </p>
      ) : record?.status === "error" ? (
        <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {record.error}
        </p>
      ) : null}

      <div className="sticky bottom-0 -mx-3 -mb-3 mt-3 flex flex-wrap justify-end gap-2 border-t-2 border-border bg-card px-3 pb-3 pt-3">
        <Button
          variant="pixel-outline"
          size="lg"
          className="h-11 px-3 md:h-10"
          onClick={() => context.closeAndFocus(active.anchor)}
        >
          Close
        </Button>
        <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
          <Link to={context.playerHref(player.id)} onClick={context.close}>
            Open player page
          </Link>
        </Button>
      </div>
    </div>
  );

  return createPortal(panel, document.body);
}
