import { useMemo, useState } from "react";
import { Link } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { GameLog } from "@/components/game-log";
import { PodStats } from "@/components/pod-stats";
import { SeasonCountdown } from "@/components/season-countdown";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Standings } from "@/components/standings";
import { TrophyCase } from "@/components/trophy-case";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA, DEMO_UNSEEN_GAME_ID } from "@/lib/demo";
import { gameCountLabel, seasonByIdOrNull, seasonIdForDate, seasonOptions } from "@/lib/season-view";
import { sortGamesNewestFirst } from "@/lib/pod-view";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { TrophyAwardEvent } from "@shared/api";
import {
  computeCommanderLeaders,
  computePairTally,
  computeStandings,
  topPartners,
} from "@shared/stats";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

export function DemoPage() {
  const [seasonId, setSeasonId] = useState("2026-09");
  const [extraSeasonId, setExtraSeasonId] = useState<string | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [unseenGameIds, setUnseenGameIds] = useState<ReadonlySet<string>>(() => new Set([DEMO_UNSEEN_GAME_ID]));
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);

  useDocumentTitle("Thursday Night Pod · demo · MTGPod");

  const demoPlayerHref = (playerId: string) => `/demo/players/${encodeURIComponent(playerId)}`;
  const season = seasonByIdOrNull(seasonId);

  const seasonGames = useMemo(
    () =>
      sortGamesNewestFirst(DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === seasonId)),
    [seasonId],
  );

  const standings = useMemo(() => computeStandings(DEMO_PLAYERS, seasonGames), [seasonGames]);
  const commanders = useMemo(() => computeCommanderLeaders(seasonGames), [seasonGames]);
  const pairs = useMemo(() => computePairTally(DEMO_PLAYERS, seasonGames), [seasonGames]);
  const partners = useMemo(() => topPartners(pairs), [pairs]);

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

  function selectSeason(id: string) {
    setSeasonId(id);
    setSelectedPlayerId(null);
  }

  function openNextSeason(id: string) {
    setExtraSeasonId(id);
    selectSeason(id);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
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
              <select
                id="season"
                value={seasonId}
                onChange={(event) => selectSeason(event.target.value)}
                className="h-11 border-2 border-border bg-card px-2 text-base text-foreground focus-visible:border-foreground md:h-10"
              >
                {switcherOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-[15px] text-ink-soft">{gameCountLabel(seasonGames.length)} played</p>
            </div>
            {season ? <SeasonCountdown season={season} onOpenNextSeason={openNextSeason} /> : null}
          </div>
        </div>
      </div>

      <main
        id="content"
        className="mx-auto grid w-full max-w-6xl flex-1 gap-x-8 gap-y-10 px-4 py-7 md:px-6 lg:grid-cols-[minmax(0,1fr)_21rem]"
      >
        <section id="standings" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <Standings
            standings={standings}
            selectedPlayerId={selectedPlayerId}
            unseenPlayerIds={unseenPlayerIds}
            flashPlayerId={null}
            onSelectPlayer={(playerId) =>
              setSelectedPlayerId((current) => (current === playerId ? null : playerId))
            }
            playerHref={demoPlayerHref}
          />
        </section>

        <aside id="stats" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PodStats
            leader={commanders[0] ?? null}
            pair={pairs[0] ?? null}
            partners={partners}
            players={DEMO_PLAYERS}
          />
        </aside>

        <section id="games" className="min-w-0 lg:col-start-1 lg:row-start-2">
          <GameLog
            games={seasonGames}
            players={DEMO_PLAYERS}
            selectedPlayerId={selectedPlayerId}
            unseenGameIds={unseenGameIds}
            onMarkAllSeen={() => setUnseenGameIds(new Set())}
            onClearSelection={() => setSelectedPlayerId(null)}
            seasonLabel={season?.label ?? ""}
            canViewGames
            isPrivate={false}
            canRecord={false}
            hasGamesElsewhere={DEMO_POD.seasonIds.some((id) => id !== seasonId)}
            playerHref={demoPlayerHref}
          />
        </section>
      </main>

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
