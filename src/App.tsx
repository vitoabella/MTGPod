import { useEffect, useMemo, useState } from "react";

import { GameLog } from "@/components/game-log";
import { PodStats } from "@/components/pod-stats";
import { RecordGameDialog } from "@/components/record-game-dialog";
import { Standings } from "@/components/standings";
import { Button } from "@/components/ui/button";
import {
  POD_NAME,
  PLAYERS,
  SAMPLE_GAMES,
  SEASONS,
  computePairTally,
  computeStandings,
  gamesInSeason,
  seasonLabel,
  topCommander,
  topPartners,
  type Game,
  type SeasonId,
} from "@/lib/pod";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

function App() {
  const [games, setGames] = useState<Game[]>(SAMPLE_GAMES);
  const [seasonId, setSeasonId] = useState<SeasonId>("season-12");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [flashPlayerId, setFlashPlayerId] = useState<string | null>(null);

  const season = SEASONS.find((candidate) => candidate.id === seasonId) ?? SEASONS[0];
  const seasonGames = useMemo(() => gamesInSeason(games, seasonId), [games, seasonId]);
  const standings = useMemo(() => computeStandings(PLAYERS, seasonGames), [seasonGames]);
  const topPair = useMemo(() => computePairTally(PLAYERS, seasonGames)[0] ?? null, [seasonGames]);
  const partners = useMemo(() => topPartners(PLAYERS, seasonGames), [seasonGames]);
  const leader = useMemo(() => topCommander(PLAYERS, seasonGames), [seasonGames]);
  const unseenCount = seasonGames.filter((game) => !game.seen).length;
  const unseenPlayerIds = useMemo(
    () => new Set(seasonGames.filter((game) => !game.seen).map((game) => game.winnerId)),
    [seasonGames],
  );

  useEffect(() => {
    if (!flashPlayerId) return;
    const timer = window.setTimeout(() => setFlashPlayerId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flashPlayerId]);

  function handleSave(game: Game) {
    setGames((current) => [game, ...current]);
    setSeasonId(game.seasonId);
    setFlashPlayerId(game.winnerId);
    setRecording(false);
  }

  function markAllSeen() {
    setGames((current) => current.map((game) => (game.seen ? game : { ...game, seen: true })));
  }

  function selectPlayer(playerId: string) {
    setSelectedPlayerId((current) => (current === playerId ? null : playerId));
  }

  return (
    <div id="top" className="min-h-dvh">
      <header className="border-b-2 border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-6">
          <a href="#top" className="font-display text-3xl leading-none text-gold md:text-4xl">
            MTGPod
          </a>
          <nav
            aria-label="Sections"
            className="order-last flex w-full items-center gap-5 md:order-none md:ml-6 md:w-auto"
          >
            <a href="#standings" className={NAV_LINK}>
              Standings
            </a>
            <a href="#games" className={NAV_LINK}>
              Games
            </a>
            <a href="#stats" className={NAV_LINK}>
              Stats
            </a>
          </nav>
          <Button
            variant="pixel"
            size="lg"
            className="ml-auto h-11 px-4 md:h-10"
            onClick={() => setRecording(true)}
          >
            Record a game
          </Button>
        </div>

        <div className="mx-auto max-w-6xl px-4 pb-4 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="font-display text-4xl leading-none md:text-5xl">{POD_NAME}</h1>
              <p className="mt-1.5 text-[15px] text-ink-soft">Commander games, recorded by hand after play</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <label htmlFor="season" className="text-[15px] text-ink-soft">
                Season
              </label>
              <select
                id="season"
                value={seasonId}
                onChange={(event) => {
                  setSeasonId(event.target.value as SeasonId);
                  setSelectedPlayerId(null);
                }}
                className="h-10 border-2 border-border bg-card px-2 text-base text-foreground focus-visible:border-foreground"
              >
                {SEASONS.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {seasonLabel(candidate)}
                  </option>
                ))}
              </select>
              <p className="text-[15px] text-ink-soft">
                {seasonGames.length} {seasonGames.length === 1 ? "game" : "games"} played
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-4 py-7 md:px-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section id="standings" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <Standings
            standings={standings}
            selectedPlayerId={selectedPlayerId}
            unseenPlayerIds={unseenPlayerIds}
            flashPlayerId={flashPlayerId}
            onSelectPlayer={selectPlayer}
          />
        </section>

        <aside id="stats" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PodStats leader={leader} pair={topPair} partners={partners} />
        </aside>

        <section id="games" className="min-w-0 lg:col-start-1 lg:row-start-2">
          <GameLog
            games={seasonGames}
            players={PLAYERS}
            selectedPlayerId={selectedPlayerId}
            unseenCount={unseenCount}
            onMarkAllSeen={markAllSeen}
            onClearSelection={() => setSelectedPlayerId(null)}
          />
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 text-[15px] text-ink-faint md:px-6">
        <p>
          Sample data: {seasonGames.length} games in {seasonLabel(season)}, recorded by hand after play. Nothing is
          connected to a database yet.
        </p>
      </footer>

      <RecordGameDialog
        open={recording}
        season={season}
        players={PLAYERS}
        onClose={() => setRecording(false)}
        onSave={handleSave}
      />
    </div>
  );
}

export default App;
