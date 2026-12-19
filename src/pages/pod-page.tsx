import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";

import { AddPlayerDialog } from "@/components/add-player-dialog";
import { AwardScreen } from "@/components/awards/award-screen";
import { PodBannerScenePicker } from "@/components/banner-scene-picker";
import { Board } from "@/components/board";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { GameHistoryControls } from "@/components/game-history-controls";
import { GameLog } from "@/components/game-log";
import { Hint } from "@/components/hint";
import { IconAction } from "@/components/icon-action";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { PodBanner } from "@/components/pod-banner";
import { PodRecord } from "@/components/pod-record";
import { PodTrophyBadges } from "@/components/pod-trophy-badges";
import { PlayerPreviewProvider } from "@/components/player-preview";
import { MostPaired, TopCommanders } from "@/components/pod-stats";
import { RecordGameDialog } from "@/components/record-game-dialog";
import { SeasonBar } from "@/components/season-bar";
import { SeasonCountdown } from "@/components/season-countdown";
import { SectionHeading } from "@/components/section-heading";
import { SectionPill } from "@/components/section-pill";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Standings } from "@/components/standings";
import { TrophyCase } from "@/components/trophy-case";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { boardMovement, preferMovement, type BoardMovement } from "@/lib/board-movement";
import { playerHrefInPod } from "@/lib/player-links";
import {
  DEFAULT_HISTORY_CHOICES,
  EVERY_SEASON_LABEL,
  hasHistoryChoices,
  historySeasonId,
  historySeasonLabel,
  readHistoryChoices,
  readSeasonParam,
  toGameHistoryQuery,
  writeHistoryChoices,
  writeSeasonParam,
  type HistoryChoices,
} from "@/lib/game-history-view";
import { adoptOwnerToken, forgetOwnerKey, ownerLink, readOwnerKey } from "@/lib/owner-key";
import { canSetPodBanner, podBannerFigures } from "@/lib/pod-banner-view";
import {
  INVITE_LINK_COPIED_CARD,
  INVITE_LINK_COPIED_NOTICE,
  INVITE_LINK_LABEL,
  podActionIds,
} from "@/lib/pod-actions";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { playSaveChime, playTap } from "@/lib/sound";
import {
  defaultSeasonId,
  gameCountLabel,
  isAllTime,
  seasonByIdOrNull,
  seasonIdForDate,
  seasonOptions,
} from "@/lib/season-view";
import {
  firstVisitBaseline,
  isGameUnseen,
  readSeenThrough,
  seenThroughMoment,
  writeSeenThrough,
} from "@/lib/seen";
import { STANDINGS_NAME, standingsCaption } from "@/lib/standings-view";
import { POD_PAGE_SECTIONS } from "@/lib/section-pill";
import { gameAwardEvent, replayAward } from "@/lib/trophy-view";
import { seasonNumberTitle } from "@/lib/season-look";
import { useSite } from "@/lib/site";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { formatGameDate, podPath } from "@/lib/pod-view";
import type { GameSaveDraft } from "@/lib/idempotency";
import { currentSeason } from "@shared/season";
import type {
  BannerScene,
  GameRecord,
  LeaderboardResponse,
  PlayerInput,
  PlayerSummary,
  PodAccess,
  PodOverviewResponse,
  PodSummary,
  PodTrophiesResponse,
  SaveGameRequest,
  SaveGameResponse,
  TrophyAwardEvent,
} from "@shared/api";
import type { PlayerOverview, StatsResponse } from "@shared/stats";

type PodData = {
  pod: PodSummary;
  players: PlayerSummary[];
  access: PodAccess;
};

type LoadStatus = "loading" | "ready" | "notFound" | "error";
type SeasonStatus = "idle" | "loading" | "ready" | "error";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

function adoptFragment(slug: string) {
  if (typeof window === "undefined") return false;
  return adoptOwnerToken({
    slug,
    hash: window.location.hash,
    pathname: window.location.pathname,
    search: window.location.search,
  });
}

export function PodPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [ownerKey, setOwnerKey] = useState<string | null>(() => {
    if (slug) adoptFragment(slug);
    return slug ? readOwnerKey(slug) : null;
  });

  const [podStatus, setPodStatus] = useState<LoadStatus>("loading");
  const [podData, setPodData] = useState<PodData | null>(null);
  const [podError, setPodError] = useState("");
  const [podReload, setPodReload] = useState(0);
  const [extraSeasonId, setExtraSeasonId] = useState<string | null>(null);

  const [seasonStatus, setSeasonStatus] = useState<SeasonStatus>("idle");
  const [seasonError, setSeasonError] = useState("");
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [games, setGames] = useState<GameRecord[]>([]);
  const [historyStatus, setHistoryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [historyError, setHistoryError] = useState("");
  const [seasonReload, setSeasonReload] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [flashPlayerId, setFlashPlayerId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [editingGame, setEditingGame] = useState<GameRecord | null>(null);
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [deletingGame, setDeletingGame] = useState<GameRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const [trophies, setTrophies] = useState<PodTrophiesResponse | null>(null);
  const [trophyStatus, setTrophyStatus] = useState<"loading" | "ready" | "error">("loading");
  const [trophyError, setTrophyError] = useState("");
  const [trophyReload, setTrophyReload] = useState(0);
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);
  /** The climb the last award hands over to, once the board has been read after a save. */
  const [pendingClimb, setPendingClimb] = useState<BoardMovement | null>(null);
  const pendingClimbRef = useRef<Promise<BoardMovement | null> | null>(null);

  const [overview, setOverview] = useState<PodOverviewResponse["overview"] | null>(null);
  const [overviewStatus, setOverviewStatus] = useState<"loading" | "ready" | "error">("loading");
  const [overviewError, setOverviewError] = useState("");
  const [overviewReload, setOverviewReload] = useState(0);
  const [place, setPlace] = useState<{ rank: number; pods: number } | null>(null);
  const [placeStatus, setPlaceStatus] = useState<"loading" | "ready" | "error">("loading");
  const [justSavedGameId, setJustSavedGameId] = useState<string | null>(null);

  const [seenThrough, setSeenThrough] = useState<string | null>(() => (slug ? readSeenThrough(slug) : null));
  const [seenInitialized, setSeenInitialized] = useState(false);

  const reducedMotion = useReducedMotion();
  const [scenePickerOpen, setScenePickerOpen] = useState(false);
  const [savingScene, setSavingScene] = useState(false);
  const [sceneError, setSceneError] = useState("");

  const availableSeasonIds = useMemo(() => {
    const ids = [...(podData?.pod.seasonIds ?? [])];
    if (extraSeasonId && !ids.includes(extraSeasonId)) ids.push(extraSeasonId);
    return ids;
  }, [podData?.pod.seasonIds, extraSeasonId]);

  const requestedSeasonId = readSeasonParam(searchParams, availableSeasonIds);
  const seasonId = podData ? (requestedSeasonId ?? defaultSeasonId(podData.pod.seasonIds)) : null;
  const season = seasonId ? seasonByIdOrNull(seasonId) : null;
  const historyChoices = useMemo(
    () => readHistoryChoices(searchParams, availableSeasonIds),
    [searchParams, availableSeasonIds],
  );
  const historyQuery = seasonId ? toGameHistoryQuery(historyChoices, seasonId) : null;
  const historyQueryKey = historyQuery ? JSON.stringify(historyQuery) : "";
  const filteredHistory = hasHistoryChoices(historyChoices);

  const setSeason = useCallback(
    (id: string, silent = false) => {
      if (!silent) playTap();
      if (podData && !isAllTime(id) && !podData.pod.seasonIds.includes(id)) setExtraSeasonId(id);
      setSearchParams(
        (previous) => {
          const next = writeSeasonParam(previous, id);
          next.delete("scope");
          return next;
        },
        { replace: true },
      );
    },
    [podData, setSearchParams],
  );

  const changeHistory = useCallback(
    (patch: Partial<HistoryChoices>) => {
      if (
        patch.playerId !== undefined ||
        patch.season !== undefined ||
        patch.sort !== undefined
      ) {
        playTap();
      }
      setSearchParams(
        (previous) => writeHistoryChoices(previous, { ...readHistoryChoices(previous, availableSeasonIds), ...patch }),
        { replace: true },
      );
    },
    [setSearchParams, availableSeasonIds],
  );

  const clearHistory = useCallback(() => {
    playTap();
    setSearchParams((previous) => writeHistoryChoices(previous, DEFAULT_HISTORY_CHOICES), { replace: true });
  }, [setSearchParams]);

  const loadOverview = useCallback(
    (playerId: string): Promise<PlayerOverview> =>
      api.getPlayerStats(slug, playerId).then((response) => response.stats),
    [slug],
  );

  // A different pod address in the same tab starts from that pod's own state.
  useEffect(() => {
    setOwnerKey(slug ? readOwnerKey(slug) : null);
    setSeenThrough(slug ? readSeenThrough(slug) : null);
    setSeenInitialized(false);
    setFlashPlayerId(null);
    setExtraSeasonId(null);
    setJustSavedGameId(null);
    // Another pod's figures are not this pod's: only a season change keeps
    // them in place while the next answer is read.
    setStats(null);
    setGames([]);
    setHistoryStatus("loading");
  }, [slug]);

  // An owner link pasted while the page is already open changes only the fragment,
  // so no reload happens. Adopt it from the hash as well as at boot.
  useEffect(() => {
    if (!slug) return;
    function adopt() {
      if (!slug) return;
      if (!adoptFragment(slug)) return;
      setOwnerKey(readOwnerKey(slug));
      setPodReload((current) => current + 1);
    }
    adopt();
    window.addEventListener("hashchange", adopt);
    return () => window.removeEventListener("hashchange", adopt);
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setPodStatus("loading");
    setPodError("");

    (async () => {
      try {
        const [podResponse, playersResponse, access] = await Promise.all([
          api.getPod(slug, ownerKey, controller.signal),
          api.getPlayers(slug, ownerKey, controller.signal),
          api.getAccess(slug, ownerKey, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setPodData({ pod: podResponse.pod, players: playersResponse.players, access });
        setPodStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "not_found") {
          setPodStatus("notFound");
          return;
        }
        if (
          ownerKey &&
          isApiRequestError(error) &&
          (error.code === "not_owner" || error.code === "owner_key_required")
        ) {
          // A stale or foreign key: forget it and read the pod as a visitor.
          forgetOwnerKey(slug);
          setOwnerKey(null);
          return;
        }
        setPodError(messageForError(error));
        setPodStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, ownerKey, podReload]);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setTrophyStatus("loading");
    setTrophyError("");

    (async () => {
      try {
        const response = await api.getTrophies(slug, null, controller.signal);
        if (controller.signal.aborted) return;
        setTrophies(response);
        setTrophyStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setTrophyError(messageForError(error));
        setTrophyStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, trophyReload]);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setOverviewStatus("loading");
    setOverviewError("");

    (async () => {
      try {
        const response = await api.getPodOverview(slug, controller.signal);
        if (controller.signal.aborted) return;
        setOverview(response.overview);
        setOverviewStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setOverviewError(messageForError(error));
        setOverviewStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, overviewReload]);

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    setPlaceStatus("loading");

    (async () => {
      try {
        const response: LeaderboardResponse = await api.getLeaderboard("all", controller.signal);
        if (controller.signal.aborted) return;
        const entry = response.pods.find((candidate) => candidate.pod.slug === slug);
        setPlace(entry ? { rank: entry.rank, pods: response.pods.length } : null);
        setPlaceStatus("ready");
      } catch {
        // The record still shows its own figures; the place cell says so.
        if (controller.signal.aborted) return;
        setPlace(null);
        setPlaceStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, overviewReload]);

  useEffect(() => {
    if (!slug || !seasonId) return;
    const controller = new AbortController();
    setSeasonStatus("loading");
    setSeasonError("");
    // The figures of the season on show stay while the next ones are read, so
    // the boards keep their height and the page does not move under the visitor.

    (async () => {
      try {
        const statsResponse = await api.getStats(slug, seasonId, ownerKey, controller.signal);
        if (controller.signal.aborted) return;
        setStats(statsResponse);
        setSeasonStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setSeasonError(messageForError(error));
        setSeasonStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, seasonId, ownerKey, seasonReload]);

  useEffect(() => {
    if (!slug || !historyQuery) return;
    if (!podData?.access.canViewGames) {
      setGames([]);
      setHistoryStatus("ready");
      setHistoryError("");
      return;
    }

    const controller = new AbortController();
    setHistoryStatus("loading");
    setHistoryError("");
    // The last list stands until the new one arrives, so choosing another
    // season does not collapse the board and move the page.

    (async () => {
      try {
        const gamesResponse = await api.getGames(slug, historyQuery, ownerKey, controller.signal);
        if (controller.signal.aborted) return;
        setGames(gamesResponse.games);
        setHistoryStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        setHistoryError(messageForError(error));
        setHistoryStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, historyQueryKey, ownerKey, podData?.access.canViewGames, seasonReload]);

  // The first visit establishes what "seen" means; later games earn a NEW mark.
  useEffect(() => {
    if (seenInitialized || historyStatus !== "ready" || !slug) return;
    if (!podData?.access.canViewGames) return;
    if (filteredHistory) {
      setSeenInitialized(true);
      return;
    }
    const stored = readSeenThrough(slug);
    if (stored) {
      setSeenThrough(stored);
    } else {
      setSeenThrough(writeSeenThrough(slug, firstVisitBaseline(games)));
    }
    setSeenInitialized(true);
  }, [seenInitialized, historyStatus, podData?.access.canViewGames, slug, games, filteredHistory]);

  useEffect(() => {
    if (!flashPlayerId) return;
    const timer = window.setTimeout(() => setFlashPlayerId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flashPlayerId]);

  useEffect(() => {
    if (copyState !== "copied") return;
    const timer = window.setTimeout(() => setCopyState("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  useEffect(() => {
    if (!exportNotice) return;
    const timer = window.setTimeout(() => setExportNotice(null), 2500);
    return () => window.clearTimeout(timer);
  }, [exportNotice]);

  const unseenGameIds = useMemo(
    () => new Set(games.filter((game) => isGameUnseen(game, seenThrough)).map((game) => game.id)),
    [games, seenThrough],
  );

  // The amber dot beside a player belongs to the standings, so it counts only
  // the unseen games of the season the standings show, or of any season for All time.
  const unseenPlayerIds = useMemo(
    () =>
      new Set(
        games
          .filter((game) => unseenGameIds.has(game.id) && (isAllTime(seasonId) || seasonIdForDate(game.playedOn) === seasonId))
          .map((game) => game.winnerId),
      ),
    [games, unseenGameIds, seasonId],
  );

  const topPair = stats?.pairs[0] ?? null;
  // The three commanders with the most wins stand on the podium beside the standings.
  const topCommanders = stats?.commanders.slice(0, 3) ?? [];
  // The standings and the two figures beside them cover one season, or every season for All time.
  const allTime = isAllTime(seasonId);

  // The seasons the administrator numbered are named with their number in the switchers and the countdown.
  const { site } = useSite();
  const switcherOptions = useMemo(() => {
    const ids = [...(podData?.pod.seasonIds ?? [])];
    if (seasonId && !ids.includes(seasonId) && !isAllTime(seasonId)) ids.unshift(seasonId);
    return seasonOptions(ids, { allTime: true, seasons: site.seasons });
  }, [podData?.pod.seasonIds, seasonId, site.seasons]);

  /** The seasons the game history's own picker offers: every season but All time, which has its own choice there. */
  const historySeasonOptions = useMemo(
    () =>
      switcherOptions
        .filter((option) => !isAllTime(option.id))
        .map((option) => ({ value: option.id, label: option.label })),
    [switcherOptions],
  );

  const gameCount = stats?.standings.reduce((total, row) => total + row.wins, 0) ?? 0;

  useDocumentTitle(podData ? `${podData.pod.name} · MTGPod` : "MTGPod");

  function retryPod() {
    setPodReload((current) => current + 1);
  }

  function retrySeason() {
    setSeasonReload((current) => current + 1);
  }

  function markAllSeen() {
    if (!slug) return;
    setSeenThrough(writeSeenThrough(slug, seenThroughMoment(games)));
  }

  /** A scene is saved as soon as a member picks it, and the banner follows at once. */
  async function chooseScene(scene: BannerScene) {
    if (savingScene) return;
    setSavingScene(true);
    setSceneError("");
    try {
      const response = await api.updatePodBanner(slug, scene, ownerKey);
      setPodData((current) => (current ? { ...current, pod: response.pod } : current));
      playTap();
    } catch (error) {
      setSceneError(messageForError(error));
    } finally {
      setSavingScene(false);
    }
  }

  async function copyOwnerLink() {
    if (!ownerKey) return;
    try {
      await navigator.clipboard.writeText(ownerLink(slug, ownerKey));
      setCopyState("copied");
      playTap();
    } catch {
      setCopyState("failed");
    }
  }

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportNotice(null);
    try {
      const { blob, filename } = await api.exportGamesCsv(slug, ownerKey);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = "noopener";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice("CSV downloaded.");
      playSaveChime();
    } catch (error) {
      setExportError(messageForError(error));
    } finally {
      setExporting(false);
    }
  }

  /** Both boards as they stand now. A board that cannot be read is null, and the climb simply does not follow. */
  async function readBoards(): Promise<{ all: LeaderboardResponse | null; season: LeaderboardResponse | null }> {
    const [all, season] = await Promise.allSettled([api.getLeaderboard("all"), api.getLeaderboard("season")]);
    return {
      all: all.status === "fulfilled" ? all.value : null,
      season: season.status === "fulfilled" ? season.value : null,
    };
  }

  async function handleSaveGame(body: SaveGameRequest, draft: GameSaveDraft): Promise<SaveGameResponse> {
    // The board as it stands before the save, so the climb can tell what the save changed.
    setPendingClimb(null);
    const before = await readBoards();
    const response = editingGame
      ? await api.updateGame(slug, editingGame.id, body, ownerKey)
      : await api.saveGame(slug, body, ownerKey, { idempotencyKey: draft.idempotencyKey });

    setPodData((current) => (current ? { ...current, pod: response.pod } : current));
    const savedSeason = seasonIdForDate(response.game.playedOn);
    if (savedSeason) setSeason(savedSeason, true);
    setSeasonReload((current) => current + 1);
    setTrophyReload((current) => current + 1);
    setOverviewReload((current) => current + 1);
    playSaveChime();
    setAwardsToPlay(response.awards);
    setFlashPlayerId(response.game.winnerId);
    setJustSavedGameId(response.game.id);
    setRecording(false);
    setEditingGame(null);

    // The board is read again while the awards play. If the pod's points grew and
    // its place rose, the last award hands over to the board's climb.
    pendingClimbRef.current = readBoards().then((after) => {
      const movement = preferMovement([
        boardMovement(before.season, after.season, slug),
        boardMovement(before.all, after.all, slug),
      ]);
      setPendingClimb(movement);
      return movement;
    });

    return response;
  }

  async function handleAddPlayer(input: PlayerInput) {
    const response = await api.addPlayer(slug, input, ownerKey);
    setPodData((current) =>
      current ? { ...current, players: [...current.players, response.player] } : current,
    );
    setSeasonReload((current) => current + 1);
    setAddingPlayer(false);
    return response;
  }

  async function handleDeleteGame() {
    if (!deletingGame) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteGame(slug, deletingGame.id, ownerKey);
      const remaining = games.filter((game) => game.id !== deletingGame.id);
      setGames(remaining);
      setDeletingGame(null);
      setSeasonReload((current) => current + 1);
      setTrophyReload((current) => current + 1);
      setOverviewReload((current) => current + 1);
      setJustSavedGameId(null);

      const isCurrent = seasonId === currentSeason().id;
      if (!filteredHistory && remaining.length === 0 && seasonId && !isCurrent) {
        setPodData((current) =>
          current
            ? {
                ...current,
                pod: { ...current.pod, seasonIds: current.pod.seasonIds.filter((id) => id !== seasonId) },
              }
            : current,
        );
        setSearchParams(
          (previous) => {
            const next = writeSeasonParam(previous, null);
            next.delete("scope");
            return next;
          },
          { replace: true },
        );
      }
    } catch (error) {
      setDeleteError(messageForError(error));
    } finally {
      setDeleting(false);
    }
  }

  if (podStatus === "notFound") {
    return (
      <MissingScreen>
        <p>
          Nothing lives at <span className="break-all text-foreground">{slug}</span>. Check the pod link you were given,
          or start a pod of your own.
        </p>
      </MissingScreen>
    );
  }

  if (podStatus === "loading" || (!podData && podStatus !== "error")) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel />
        </main>
      </div>
    );
  }

  if (podStatus === "error" || !podData) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel title="The pod did not load" message={podError} onRetry={retryPod} />
        </main>
      </div>
    );
  }

  const { pod, players, access } = podData;
  // The season the history reads may be another one than the standings show.
  const shownSeasonId = historySeasonId(historyChoices, seasonId ?? "");
  const hasGamesElsewhere = shownSeasonId !== null && pod.seasonIds.some((id) => id !== shownSeasonId);
  const playerHref = (playerId: string) => playerHrefInPod(players, slug, playerId);
  const skin = podSkinOf(pod);
  const figures = podBannerFigures(players, skin);
  const maySetBanner = canSetPodBanner(access);
  const actions = podActionIds({
    isOwner: access.isOwner,
    canRecord: access.canRecord,
    holdsOwnerKey: ownerKey !== null,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={podSkinStyle(skin)}>
      <SiteHeader
        nav={
          <>
            <a href="#standings" className={NAV_LINK}>
              {STANDINGS_NAME}
            </a>
            <a href="#games" className={NAV_LINK}>
              Games
            </a>
            <a href="#stats" className={NAV_LINK}>
              Stats
            </a>
            <a href="#trophies" className={NAV_LINK}>
              Trophies
            </a>
          </>
        }
        action={
          access.canRecord ? (
            <Button
              variant="pixel-accent"
              size="lg"
              className="h-11 px-4 md:h-10"
              onClick={() => {
                setEditingGame(null);
                setRecording(true);
              }}
            >
              Record a game
            </Button>
          ) : undefined
        }
      />

      <SectionPill sections={POD_PAGE_SECTIONS} />

      {/* The pod's banner is its cover: the full width of the page, with the pod's name under it. The outline waits for it to pass. */}
      <div data-section-pill-wait="" className="mx-auto w-full max-w-6xl">
        <PodBanner
          scene={pod.banner.scene}
          figures={figures}
          animate={!reducedMotion}
          shape="cover"
          name={pod.name}
          className="border-b-2 border-border"
        />
      </div>

      <div className="mx-auto w-full max-w-6xl pl-4 pr-13 md:pl-6 md:pr-13 min-[1240px]:pr-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: pod.name }]} />
          {maySetBanner ? (
            <Button
              variant="pixel-outline"
              size="lg"
              className="h-11 px-3 md:h-10"
              aria-expanded={scenePickerOpen}
              aria-controls="pod-banner-scenes"
              onClick={() => {
                setScenePickerOpen((current) => !current);
                setSceneError("");
              }}
            >
              {scenePickerOpen ? "Hide scenes" : "Change scene"}
            </Button>
          ) : null}
        </div>

        {maySetBanner && scenePickerOpen ? (
          <div className="mt-3 border-2 border-foreground bg-background p-3 md:p-4">
            <PodBannerScenePicker
              id="pod-banner-scenes"
              scene={pod.banner.scene}
              disabled={savingScene}
              onChoose={(scene) => void chooseScene(scene)}
            />
            <p role="status" className="mt-2 text-[13px] text-ink-faint">
              {savingScene ? "Saving the scene…" : "The banner shows the saved scene."}
            </p>
            {sceneError ? (
              <p role="alert" className="mt-2 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
                {sceneError}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-display text-4xl leading-none break-words md:text-5xl">{pod.name}</h1>
              {overview && trophies ? (
                <PodTrophyBadges
                  rarestTrophies={overview.rarestTrophies}
                  awards={trophies.awards}
                  rarity={trophies.rarity}
                  onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
                />
              ) : null}
            </div>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              {pod.tagline ?? "Commander games, recorded by hand after play"}
            </p>
            <p className="mt-2 flex items-center text-[13px] uppercase tracking-[0.08em] text-ink-faint">
              <PixelTooltip
                label="Who can see the games"
                content={
                  pod.isPrivate
                    ? "Only the pod's members see the games. Standings and stats stay public."
                    : "Anyone with the link can see the games."
                }
              >
                <button
                  type="button"
                  className="cursor-help border border-border px-1.5 py-0.5 text-[13px] uppercase tracking-[0.08em] hover:border-foreground hover:text-foreground focus-visible:border-foreground"
                >
                  {pod.isPrivate ? "Private pod" : "Public pod"}
                </button>
              </PixelTooltip>
            </p>
          </div>

          {/* The clock keeps its room on All time too, so choosing it does not move the band. */}
          <div className="flex min-h-[4.5rem] w-full items-start sm:w-auto">
            {season ? (
              <SeasonCountdown
                season={season}
                title={seasonNumberTitle(site.seasons, season.id) ?? undefined}
                onOpenNextSeason={setSeason}
              />
            ) : null}
          </div>
        </div>
      </div>

      <SeasonBar
        seasonId={seasonId ?? ""}
        options={switcherOptions.map((option) => ({ value: option.id, label: option.label }))}
        onChange={(value) => setSeason(value)}
        gameCount={stats ? gameCount : null}
        changing={seasonStatus === "loading"}
      />

      <div className="mx-auto w-full max-w-6xl pl-4 pr-13 md:pl-6 md:pr-13 min-[1240px]:pr-6">
        {access.canRecord ? (
          <section
            aria-label={access.isOwner ? "Owner tools" : "Recording tools"}
            className="mt-4 border-2 border-foreground px-4 py-3"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="flex items-center gap-2 text-[15px]">
                <span className="font-bold uppercase tracking-wide">
                  {access.isOwner ? "You own this pod." : "You can record games here."}
                </span>
                <Hint label="How you hold this pod">
                  {access.isOwner
                    ? ownerKey
                      ? "This browser holds the owner key."
                      : access.user
                        ? `Signed in as ${access.user.name}.`
                        : "Your account is an owner of this pod."
                    : access.user
                      ? `Signed in as ${access.user.name}.`
                      : "This browser holds the owner key."}
                </Hint>
              </p>
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {actions.includes("settings") ? (
                  <IconAction label="Pod settings" icon="pod-settings" to={`${podPath(slug)}/settings`} />
                ) : null}
                {actions.includes("invite-link") ? (
                  <IconAction
                    label={INVITE_LINK_LABEL}
                    card={copyState === "copied" ? INVITE_LINK_COPIED_CARD : undefined}
                    icon="invite-link"
                    onClick={() => void copyOwnerLink()}
                  />
                ) : null}
                {actions.includes("add-player") ? (
                  <IconAction label="Add player" icon="add-player" onClick={() => setAddingPlayer(true)} />
                ) : null}
              </div>
            </div>
            {copyState === "copied" ? (
              <p role="status" className="mt-2 text-[13px] text-ink-faint">
                {INVITE_LINK_COPIED_NOTICE}
              </p>
            ) : null}
            {copyState === "failed" && ownerKey ? (
              <div className="mt-3 space-y-1.5">
                <p className="text-[13px] text-destructive">
                  The browser would not copy for you. Select this link and copy it by hand.
                </p>
                <textarea
                  readOnly
                  rows={3}
                  aria-label="Your owner link"
                  value={ownerLink(slug, ownerKey)}
                  onFocus={(event) => event.currentTarget.select()}
                  className="block w-full resize-none break-all border-2 border-border bg-background px-2 py-2 text-[15px] leading-snug text-ink-soft"
                />
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      <main
        id="content"
        className="hold-scroll mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 pb-10 pl-4 pr-13 pt-6 md:gap-10 md:pl-6 md:pr-13 min-[1240px]:pr-6"
      >
        <PlayerPreviewProvider
          cacheKey={slug}
          players={players}
          trophies={trophies}
          podAccent={skin.accent}
          playerHref={playerHref}
          loadOverview={loadOverview}
        >
          <Board>
            {overviewStatus === "loading" && !overview ? (
              <LoadingPanel label="Loading the pod record" note="Counting every season, trophy and game night." />
            ) : overviewStatus === "error" ? (
              <ErrorPanel
                title="The pod record did not load"
                message={overviewError}
                onRetry={() => setOverviewReload((current) => current + 1)}
              />
            ) : overview ? (
              <PodRecord
                overview={overview}
                players={players}
                podAccent={skin.accent}
                place={place}
                placeStatus={placeStatus}
                statsHref={`${podPath(slug)}/stats`}
              />
            ) : null}
          </Board>

          <Board>
            <SectionHeading bar emblem="podium" id="standings-heading">
              {STANDINGS_NAME}
            </SectionHeading>
            {seasonStatus === "loading" && !stats ? (
              <div className="mt-4">
                <LoadingPanel
                  label={allTime ? "Loading every season" : "Loading the season"}
                  note={allTime ? "Pulling every game and the standings over all of them." : "Pulling the games and standings for this season."}
                />
              </div>
            ) : seasonStatus === "error" ? (
              <div className="mt-4">
                <ErrorPanel
                  title={allTime ? "All time did not load" : "This season did not load"}
                  message={seasonError}
                  onRetry={retrySeason}
                />
              </div>
            ) : (
              <>
                <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
                  <section id="standings" aria-labelledby="standings-heading" className="min-w-0">
                    <Standings
                      standings={stats?.standings ?? []}
                      caption={standingsCaption(allTime)}
                      unseenPlayerIds={unseenPlayerIds}
                      flashPlayerId={flashPlayerId}
                      podAccent={skin.accent}
                    />
                  </section>

                  <aside
                    id="stats"
                    className="min-w-0 border-t-2 border-border pt-6 lg:border-l-2 lg:border-t-0 lg:pl-8 lg:pt-0"
                  >
                    <TopCommanders
                      leaders={topCommanders}
                      players={players}
                      allTime={allTime}
                      podAccent={skin.accent}
                    />
                  </aside>
                </div>
                <MostPaired
                  pair={topPair}
                  totalGames={gameCount}
                  allTime={allTime}
                  scene={pod.banner.scene}
                  animate={!reducedMotion}
                  podAccent={skin.accent}
                />
              </>
            )}
          </Board>

          <Board id="games" className="min-w-0">
            <GameLog
              games={games}
              players={players}
              unseenGameIds={unseenGameIds}
              onMarkAllSeen={markAllSeen}
              seasonLabel={historySeasonLabel(historyChoices, season ?? (allTime ? { label: EVERY_SEASON_LABEL } : null))}
              canViewGames={access.canViewGames}
              isPrivate={pod.isPrivate}
              canRecord={access.canRecord}
              hasGamesElsewhere={hasGamesElsewhere}
              isFiltered={filteredHistory}
              onClearFilters={clearHistory}
              controls={
                <GameHistoryControls
                  choices={historyChoices}
                  onChange={changeHistory}
                  onClear={clearHistory}
                  seasons={historySeasonOptions}
                  pageSeasonId={seasonId ?? ""}
                  players={players}
                />
              }
              sort={historyChoices.sort}
              searchQuery={historyChoices.query}
              justSavedGameId={justSavedGameId}
              historyStatus={historyStatus}
              historyError={historyError}
              onRetryHistory={() => setSeasonReload((current) => current + 1)}
              onRecordGame={() => {
                setEditingGame(null);
                setRecording(true);
              }}
              onEditGame={(game) => setEditingGame(game)}
              onDeleteGame={(game) => {
                setDeleteError(null);
                setDeletingGame(game);
              }}
              onPlayAward={(game, award, index) =>
                setAwardsToPlay([gameAwardEvent(game, award, index)])
              }
              exporting={exporting}
              exportNotice={exportNotice}
              exportError={exportError}
              onExport={() => void exportCsv()}
            />
          </Board>
        </PlayerPreviewProvider>

        <Board id="trophies">
          {trophyStatus === "loading" && !trophies ? (
            <LoadingPanel label="Loading the trophy case" note="Reading the pod's badges and points." />
          ) : trophyStatus === "error" ? (
            <ErrorPanel
              title="The trophy case did not load"
              message={trophyError}
              onRetry={() => setTrophyReload((current) => current + 1)}
            />
          ) : trophies ? (
            <TrophyCase
              trophies={trophies}
              players={players}
              playerHref={playerHref}
              podAccent={skin.accent}
              onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
            />
          ) : null}
        </Board>
      </main>

      <SiteFooter>
        <p>
          MTGPod · {pod.name} ·{" "}
          {seasonStatus === "ready"
            ? `${gameCountLabel(gameCount)} ${allTime ? "all time" : "this season"}`
            : seasonStatus === "loading"
              ? "loading this season"
              : "season data unavailable"}
          .
        </p>
      </SiteFooter>

      {access.canRecord ? (
        <RecordGameDialog
          open={recording || editingGame !== null}
          players={players}
          seasonIds={pod.seasonIds}
          lastBracket={stats?.lastBracket ?? null}
          game={editingGame}
          onClose={() => {
            setRecording(false);
            setEditingGame(null);
          }}
          onSave={handleSaveGame}
        />
      ) : null}

      {access.canRecord ? (
        <AddPlayerDialog open={addingPlayer} onClose={() => setAddingPlayer(false)} onCreate={handleAddPlayer} />
      ) : null}

      {awardsToPlay.length > 0 ? (
        <AwardScreen
          awards={awardsToPlay}
          players={players}
          finishLabel={pendingClimb ? "See the board" : undefined}
          onDone={(reason) => {
            setAwardsToPlay([]);
            // The climb follows only a show watched to the end; skipping returns to the pod.
            const pending = pendingClimbRef.current;
            pendingClimbRef.current = null;
            setPendingClimb(null);
            if (reason !== "finished" || !pending) return;
            void pending.then((climb) => {
              if (climb) navigate("/leaderboard", { state: { movement: climb } });
            });
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deletingGame !== null}
        title="Delete this game?"
        confirmLabel="Delete game"
        busyLabel="Deleting…"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void handleDeleteGame()}
        onCancel={() => {
          if (deleting) return;
          setDeletingGame(null);
          setDeleteError(null);
        }}
      >
        {deletingGame ? (
          <>
            <p>
              The game from {formatGameDate(deletingGame.playedOn)} won by{" "}
              {players.find((player) => player.id === deletingGame.winnerId)?.name ?? "an unknown player"} will be
              removed.
            </p>
            <p>Standings and statistics are recalculated without it. This cannot be undone.</p>
          </>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
