import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { Board } from "@/components/board";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GameHistoryControls } from "@/components/game-history-controls";
import { GameLog } from "@/components/game-log";
import { Hint } from "@/components/hint";
import { PixelSelect } from "@/components/pixel-select";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { PlayerPreviewProvider } from "@/components/player-preview";
import { PodBanner } from "@/components/pod-banner";
import { PodRecord } from "@/components/pod-record";
import { PodTrophyBadges } from "@/components/pod-trophy-badges";
import { MostPaired, TopCommanders } from "@/components/pod-stats";
import { SeasonCountdown } from "@/components/season-countdown";
import { SectionHeading } from "@/components/section-heading";
import { SectionPill } from "@/components/section-pill";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Standings } from "@/components/standings";
import { TrophyCase } from "@/components/trophy-case";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_LEADERBOARD_PLACE, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA, DEMO_UNSEEN_GAME_ID } from "@/lib/demo";
import { demoPlayerHref as demoPlayerHrefIn } from "@/lib/player-links";
import {
  DEFAULT_HISTORY_CHOICES,
  EVERY_SEASON_LABEL,
  hasHistoryChoices,
  historySeasonId,
  historySeasonLabel,
  readHistoryChoices,
  readSeasonParam,
  toGameFilter,
  writeHistoryChoices,
  writeSeasonParam,
  type HistoryChoices,
} from "@/lib/game-history-view";
import { gameCountLabel, isAllTime, seasonByIdOrNull, seasonIdForDate, seasonOptions } from "@/lib/season-view";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { podBannerFigures } from "@/lib/pod-banner-view";
import { sortGamesNewestFirst } from "@/lib/pod-view";
import { playTap } from "@/lib/sound";
import { STANDINGS_NAME, standingsCaption } from "@/lib/standings-view";
import { POD_PAGE_SECTIONS } from "@/lib/section-pill";
import { gameAwardEvent, replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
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
  const [unseenGameIds, setUnseenGameIds] = useState<ReadonlySet<string>>(() => new Set([DEMO_UNSEEN_GAME_ID]));
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);
  const reducedMotion = useReducedMotion();
  const figures = useMemo(() => podBannerFigures(DEMO_PLAYERS, DEMO_SKIN), []);

  useDocumentTitle("Thursday Night Pod · demo · MTGPod");

  const demoPlayerHref = (playerId: string) => demoPlayerHrefIn(DEMO_PLAYERS, playerId);
  const availableSeasonIds = useMemo(() => {
    const ids = [...DEMO_POD.seasonIds];
    if (extraSeasonId && !ids.includes(extraSeasonId)) ids.push(extraSeasonId);
    return ids;
  }, [extraSeasonId]);
  const seasonId = readSeasonParam(searchParams, availableSeasonIds) ?? "2026-09";
  const historyChoices = useMemo(
    () => readHistoryChoices(searchParams, availableSeasonIds),
    [searchParams, availableSeasonIds],
  );
  const filteredHistory = hasHistoryChoices(historyChoices);
  const season = seasonByIdOrNull(seasonId);
  // The standings and the two figures beside them cover one season, or every season for All time.
  const allTime = isAllTime(seasonId);

  const seasonGames = useMemo(
    () =>
      sortGamesNewestFirst(allTime ? DEMO_GAMES : DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === seasonId)),
    [seasonId, allTime],
  );

  // The history reads its own season: the page's, another one, or every season.
  const shownSeasonId = historySeasonId(historyChoices, seasonId);
  const historyGames = useMemo(() => {
    const base =
      shownSeasonId === null
        ? DEMO_GAMES
        : DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === shownSeasonId);
    return sortGames(filterGames(base, DEMO_PLAYERS, toGameFilter(historyChoices, seasonId)), historyChoices.sort);
  }, [historyChoices, seasonId, shownSeasonId]);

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
    if (extraSeasonId && !ids.includes(extraSeasonId) && !isAllTime(extraSeasonId)) ids.unshift(extraSeasonId);
    if (!ids.includes(seasonId) && !isAllTime(seasonId)) ids.unshift(seasonId);
    return seasonOptions(ids, { allTime: true });
  }, [extraSeasonId, seasonId]);

  // The history's own picker offers every season; All time has its own choice there.
  const historySeasonOptions = useMemo(
    () =>
      switcherOptions
        .filter((option) => !isAllTime(option.id))
        .map((option) => ({ value: option.id, label: option.label })),
    [switcherOptions],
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
        (previous) =>
          writeHistoryChoices(previous, { ...readHistoryChoices(previous, availableSeasonIds), ...patch }),
        { replace: true },
      );
    },
    [setSearchParams, availableSeasonIds],
  );

  const clearHistory = useCallback(() => {
    playTap();
    setSearchParams((previous) => writeHistoryChoices(previous, DEFAULT_HISTORY_CHOICES), { replace: true });
  }, [setSearchParams]);

  const loadOverview = useCallback(async (playerId: string) => {
    const player = DEMO_PLAYERS.find((candidate) => candidate.id === playerId);
    if (!player) throw new Error("No demo player at that address.");
    return computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES);
  }, []);

  function selectSeason(id: string) {
    playTap();
    if (!isAllTime(id) && !DEMO_POD.seasonIds.includes(id)) setExtraSeasonId(id);
    setSearchParams(
      (previous) => {
        const next = writeSeasonParam(previous, id);
        next.delete("scope");
        return next;
      },
      { replace: true },
    );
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
          <Button variant="pixel" size="lg" className="h-11 px-4 md:h-10" asChild>
            <Link to="/create">Create a pod</Link>
          </Button>
        }
      />

      <SectionPill sections={POD_PAGE_SECTIONS} />

      {/* The demo pod's cover, the same banner a real pod shows. The outline waits for it to pass. */}
      <div data-section-pill-wait="" className="mx-auto w-full max-w-6xl">
        <PodBanner
          scene={DEMO_POD.banner.scene}
          figures={figures}
          animate={!reducedMotion}
          shape="cover"
          name={DEMO_POD.name}
          className="border-b-2 border-border"
        />
      </div>

      <div className="mx-auto w-full max-w-6xl pl-4 pr-13 md:pl-6 md:pr-13 min-[1240px]:pr-6">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Demo pod" }]} className="pt-2" />

        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-display text-4xl leading-none break-words md:text-5xl">{DEMO_POD.name}</h1>
              <PodTrophyBadges
                rarestTrophies={overview.rarestTrophies}
                awards={DEMO_TROPHY_DATA.response.awards}
                rarity={DEMO_TROPHY_DATA.response.rarity}
                onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
              />
            </div>
            <p className="mt-1.5 text-[15px] text-ink-soft">{DEMO_POD.tagline}</p>
            <p className="mt-2 flex items-center gap-2 text-[13px] uppercase tracking-[0.08em] text-ink-faint">
              <PixelTooltip label="What the demo pod is" content="Sample data. Nothing here is saved.">
                <button
                  type="button"
                  className="cursor-help border border-border px-1.5 py-0.5 text-[13px] uppercase tracking-[0.08em] hover:border-foreground hover:text-foreground focus-visible:border-foreground"
                >
                  Demo pod
                </button>
              </PixelTooltip>
            </p>
          </div>

          <div className="flex w-full flex-wrap items-start gap-3 sm:w-auto">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="flex items-center gap-1.5">
                <label htmlFor="season" className="text-[15px] text-ink-soft">
                  Season
                </label>
                <Hint label="How the seasons run">
                  Seasons run January–April, May–August and September–December.
                </Hint>
              </span>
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
      </div>

      <main
        id="content"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 pb-10 pl-4 pr-13 pt-6 md:gap-10 md:pl-6 md:pr-13 min-[1240px]:pr-6"
      >
        <PlayerPreviewProvider
          cacheKey="demo"
          players={DEMO_PLAYERS}
          trophies={DEMO_TROPHY_DATA.response}
          podAccent={DEMO_SKIN.accent}
          playerHref={demoPlayerHref}
          loadOverview={loadOverview}
        >
          <Board>
            <PodRecord
              overview={overview}
              players={DEMO_PLAYERS}
              podAccent={DEMO_SKIN.accent}
              place={DEMO_LEADERBOARD_PLACE}
              placeStatus="ready"
              statsHref="/demo/stats"
            />
          </Board>

          <Board>
            <SectionHeading bar emblem="podium" id="standings-heading">
              {STANDINGS_NAME}
            </SectionHeading>
            <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
              <section id="standings" aria-labelledby="standings-heading" className="min-w-0">
                <Standings
                  standings={standings}
                  caption={standingsCaption(allTime)}
                  unseenPlayerIds={unseenPlayerIds}
                  flashPlayerId={null}
                  podAccent={DEMO_SKIN.accent}
                />
              </section>

              <aside
                id="stats"
                className="min-w-0 border-t-2 border-border pt-6 lg:border-l-2 lg:border-t-0 lg:pl-8 lg:pt-0"
              >
                <TopCommanders
                  leaders={commanders.slice(0, 3)}
                  players={DEMO_PLAYERS}
                  allTime={allTime}
                  podAccent={DEMO_SKIN.accent}
                />
              </aside>
            </div>
            <MostPaired
              pair={pairs[0] ?? null}
              totalGames={seasonGames.length}
              allTime={allTime}
              scene={DEMO_POD.banner.scene}
              animate={!reducedMotion}
              podAccent={DEMO_SKIN.accent}
            />
          </Board>

          <Board id="games" className="min-w-0">
            <GameLog
              games={historyGames}
              players={DEMO_PLAYERS}
              unseenGameIds={unseenGameIds}
              onMarkAllSeen={() => setUnseenGameIds(new Set())}
              seasonLabel={historySeasonLabel(historyChoices, season ?? (allTime ? { label: EVERY_SEASON_LABEL } : null))}
              canViewGames
              isPrivate={false}
              canRecord={false}
              hasGamesElsewhere={
                shownSeasonId !== null && DEMO_POD.seasonIds.some((id) => id !== shownSeasonId)
              }
              isFiltered={filteredHistory}
              onClearFilters={clearHistory}
              controls={
                <GameHistoryControls
                  choices={historyChoices}
                  onChange={changeHistory}
                  onClear={clearHistory}
                  seasons={historySeasonOptions}
                  pageSeasonId={seasonId}
                  players={DEMO_PLAYERS}
                />
              }
              sort={historyChoices.sort}
              searchQuery={historyChoices.query}
              justSavedGameId={null}
              onPlayAward={(game, award, index) =>
                setAwardsToPlay([gameAwardEvent(game, award, index)])
              }
            />
          </Board>
        </PlayerPreviewProvider>

        <Board id="trophies">
          <TrophyCase
            trophies={DEMO_TROPHY_DATA.response}
            players={DEMO_PLAYERS}
            playerHref={demoPlayerHref}
            podAccent={DEMO_SKIN.accent}
            onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
          />
        </Board>
      </main>

      <SiteFooter>
        <p>
          Sample data: {DEMO_GAMES.length} games across {DEMO_POD.seasonIds.length} seasons for a made-up pod. Nothing
          here is saved.{" "}
          <Link to="/create" className="underline underline-offset-4 hover:text-foreground">
            Create a pod
          </Link>{" "}
          to start your own.
        </p>
      </SiteFooter>

      {awardsToPlay.length > 0 ? (
        <AwardScreen awards={awardsToPlay} players={DEMO_PLAYERS} onDone={() => setAwardsToPlay([])} />
      ) : null}
    </div>
  );
}
