import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { GameHistoryControls } from "@/components/game-history-controls";
import { GameLog } from "@/components/game-log";
import { PixelSelect } from "@/components/pixel-select";
import { PlayerPreviewProvider } from "@/components/player-preview";
import { PodRecord } from "@/components/pod-record";
import { PodStats } from "@/components/pod-stats";
import { SeasonCountdown } from "@/components/season-countdown";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Standings } from "@/components/standings";
import { TrophyCase } from "@/components/trophy-case";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_LEADERBOARD_PLACE, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA, DEMO_UNSEEN_GAME_ID } from "@/lib/demo";
import {
  DEFAULT_HISTORY_CHOICES,
  hasHistoryChoices,
  readHistoryChoices,
  readSeasonParam,
  toGameFilter,
  writeHistoryChoices,
  writeSeasonParam,
  type HistoryChoices,
} from "@/lib/game-history-view";
import { gameCountLabel, seasonByIdOrNull, seasonIdForDate, seasonOptions } from "@/lib/season-view";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { sortGamesNewestFirst } from "@/lib/pod-view";
import { playTap } from "@/lib/sound";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { TrophyAwardEvent } from "@shared/api";
import { filterGames, sortGames } from "@shared/game-history";
import {
  computeCommanderLeaders,
  computePairTally,
  computePlayerOverview,
  computePodOverview,
  computeStandings,
} from "@shared/stats";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";
const DEMO_SKIN = podSkinOf(DEMO_POD);

export function DemoPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [extraSeasonId, setExtraSeasonId] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [unseenGameIds, setUnseenGameIds] = useState<ReadonlySet<string>>(() => new Set([DEMO_UNSEEN_GAME_ID]));
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);

  useDocumentTitle("Thursday Night Pod · demo · MTGPod");

  const demoPlayerHref = (playerId: string) => `/demo/players/${encodeURIComponent(playerId)}`;
  const availableSeasonIds = useMemo(() => {
    const ids = [...DEMO_POD.seasonIds];
    if (extraSeasonId && !ids.includes(extraSeasonId)) ids.push(extraSeasonId);
    return ids;
  }, [extraSeasonId]);
  const seasonId = readSeasonParam(searchParams, availableSeasonIds) ?? "2026-09";
  const historyChoices = useMemo(() => readHistoryChoices(searchParams), [searchParams]);
  const filteredHistory = hasHistoryChoices(historyChoices);
  const season = seasonByIdOrNull(seasonId);

  const seasonGames = useMemo(
    () =>
      sortGamesNewestFirst(DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === seasonId)),
    [seasonId],
  );

  const historyGames = useMemo(() => {
    const base = historyChoices.allSeasons
      ? DEMO_GAMES
      : DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === seasonId);
    return sortGames(filterGames(base, DEMO_PLAYERS, toGameFilter(historyChoices, seasonId)), historyChoices.sort);
  }, [historyChoices, seasonId]);

  const standings = useMemo(() => computeStandings(DEMO_PLAYERS, seasonGames), [seasonGames]);
  const commanders = useMemo(() => computeCommanderLeaders(seasonGames), [seasonGames]);
  const pairs = useMemo(() => computePairTally(DEMO_PLAYERS, seasonGames), [seasonGames]);
  const overview = useMemo(
    () =>
      computePodOverview({
        players: DEMO_PLAYERS,
        games: DEMO_GAMES,
        trophies: DEMO_TROPHY_DATA.response,
      }),
    [],
  );

  const unseenPlayerIds = useMemo(() => {
    const winners = seasonGames.filter((game) => unseenGameIds.has(game.id)).map((game) => game.winnerId);
    return new Set(winners);
  }, [seasonGames, unseenGameIds]);

  const switcherOptions = useMemo(() => {
    const ids = [...DEMO_POD.seasonIds];
    if (extraSeasonId && !ids.includes(extraSeasonId)) ids.unshift(extraSeasonId);
    if (!ids.includes(seasonId)) ids.unshift(seasonId);
    return seasonOptions(ids);
  }, [extraSeasonId, seasonId]);

  const changeHistory = useCallback(
    (patch: Partial<HistoryChoices>) => {
      if (
        patch.playerId !== undefined ||
        patch.flavor !== undefined ||
        patch.allSeasons !== undefined ||
        patch.sort !== undefined
      ) {
        playTap();
      }
      setSearchParams(
        (previous) => writeHistoryChoices(previous, { ...readHistoryChoices(previous), ...patch }),
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const clearHistory = useCallback(() => {
    playTap();
    setSearchParams((previous) => writeHistoryChoices(previous, DEFAULT_HISTORY_CHOICES), { replace: true });
    setSelectedPlayerId(null);
  }, [setSearchParams]);

  const showOnlyGames = useCallback(
    (playerId: string) => {
      changeHistory({ playerId });
      setSelectedPlayerId(null);
    },
    [changeHistory],
  );

  const loadOverview = useCallback(async (playerId: string) => {
    const player = DEMO_PLAYERS.find((candidate) => candidate.id === playerId);
    if (!player) throw new Error("No demo player at that address.");
    return computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES);
  }, []);

  function selectSeason(id: string) {
    playTap();
    if (!DEMO_POD.seasonIds.includes(id)) setExtraSeasonId(id);
    setSearchParams(
      (previous) => {
        const next = writeSeasonParam(previous, id);
        next.delete("scope");
        return next;
      },
      { replace: true },
    );
    setSelectedPlayerId(null);
  }

  function openNextSeason(id: string) {
    setExtraSeasonId(id);
    selectSeason(id);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={podSkinStyle(DEMO_SKIN)}>
      <SiteHeader
        account={false}
        nav={
          <>
            <a href="#standings" className={NAV_LINK}>
              Standings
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
          <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/create">Create a pod</Link>
          </Button>
        }
      />

      <div className="mx-auto w-full max-w-6xl px-4 pb-4 pt-5 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-display text-4xl leading-none break-words md:text-5xl">{DEMO_POD.name}</h1>
            <p className="mt-1.5 text-[15px] text-ink-soft">{DEMO_POD.tagline}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] uppercase tracking-[0.08em] text-ink-faint">
              <span className="border border-border px-1.5 py-0.5">Demo pod</span>
              <span>Sample data. Nothing here is saved.</span>
            </p>
          </div>

          <div className="flex w-full flex-wrap items-start gap-3 sm:w-auto">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <label htmlFor="season" className="text-[15px] text-ink-soft">
                Season
              </label>
              <PixelSelect
                id="season"
                value={seasonId}
                onChange={selectSeason}
                ariaLabel="Season"
                className="w-52"
                options={switcherOptions.map((option) => ({ value: option.id, label: option.label }))}
              />
              <p className="text-[15px] text-ink-soft">{gameCountLabel(seasonGames.length)} played</p>
            </div>
            {season ? <SeasonCountdown season={season} onOpenNextSeason={openNextSeason} /> : null}
          </div>
        </div>

        <PodRecord
          overview={overview}
          players={DEMO_PLAYERS}
          place={DEMO_LEADERBOARD_PLACE}
          placeStatus="ready"
          rankedPods={DEMO_TROPHY_DATA.response.rarity.rankedPods}
          statsHref="/demo/stats"
          trophyRoomHref="#trophies"
        />
      </div>

      <PlayerPreviewProvider
        cacheKey="demo"
        players={DEMO_PLAYERS}
        trophies={DEMO_TROPHY_DATA.response}
        podAccent={DEMO_SKIN.accent}
        playerHref={demoPlayerHref}
        loadOverview={loadOverview}
        onShowOnlyGames={showOnlyGames}
      >
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 md:px-6">
          <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <section id="standings" className="min-w-0">
              <Standings
                standings={standings}
                selectedPlayerId={selectedPlayerId}
                unseenPlayerIds={unseenPlayerIds}
                flashPlayerId={null}
                onSelectPlayer={(playerId) =>
                  setSelectedPlayerId((current) => (current === playerId ? null : playerId))
                }
              />
            </section>

            <aside id="stats" className="min-w-0">
              <PodStats leader={commanders[0] ?? null} pair={pairs[0] ?? null} players={DEMO_PLAYERS} />
            </aside>
          </div>

          <section id="games" className="mt-10 min-w-0">
            <GameLog
              games={historyGames}
              players={DEMO_PLAYERS}
              selectedPlayerId={selectedPlayerId}
              unseenGameIds={unseenGameIds}
              onMarkAllSeen={() => setUnseenGameIds(new Set())}
              onClearSelection={() => setSelectedPlayerId(null)}
              seasonLabel={historyChoices.allSeasons ? "Every season" : season?.label ?? ""}
              canViewGames
              isPrivate={false}
              canRecord={false}
              hasGamesElsewhere={DEMO_POD.seasonIds.some((id) => id !== seasonId)}
              isFiltered={filteredHistory}
              onClearFilters={clearHistory}
              controls={
                <GameHistoryControls
                  choices={historyChoices}
                  onChange={changeHistory}
                  onClear={clearHistory}
                  seasonLabel={season?.label ?? ""}
                  players={DEMO_PLAYERS}
                />
              }
              sort={historyChoices.sort}
              searchQuery={historyChoices.query}
              justSavedGameId={null}
            />
          </section>
        </main>
      </PlayerPreviewProvider>

      <section id="trophies" className="mx-auto w-full max-w-6xl px-4 pb-10 md:px-6">
        <TrophyCase
          trophies={DEMO_TROPHY_DATA.response}
          players={DEMO_PLAYERS}
          playerHref={demoPlayerHref}
          settingsHref={null}
          onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
        />
      </section>

      <SiteFooter>
        <p>
          Sample data: {DEMO_GAMES.length} games across {DEMO_POD.seasonIds.length} seasons for a made-up pod, with the
          trophies those games earn. Nothing here is saved, and the record form is turned off on this page.
        </p>
        <p className="mt-1">
          The real pod pages hold the same screen with its own games.{" "}
          <Link to="/create" className="underline underline-offset-4 hover:text-foreground">
            Create a pod
          </Link>{" "}
          to start one.
        </p>
      </SiteFooter>

      {awardsToPlay.length > 0 ? (
        <AwardScreen awards={awardsToPlay} players={DEMO_PLAYERS} onDone={() => setAwardsToPlay([])} />
      ) : null}
    </div>
  );
}
