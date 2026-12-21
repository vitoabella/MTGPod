import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PodStatisticsView } from "@/components/statistics-view";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD } from "@/lib/demo";
import { demoPlayerHref } from "@/lib/player-links";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { seasonIdForDate } from "@/lib/season-view";
import {
  SEASON_PARAM,
  readSeasonParam,
  seasonIsKnown,
} from "@/lib/statistics-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { computePodStatistics } from "@shared/stats";
import { ALL_SEASONS } from "@shared/api";

const DEMO_SKIN = podSkinOf(DEMO_POD);
/** The season the demo pod page opens on: the one its latest games were played in. */
const DEMO_OPENING_SEASON = "2027-09";

/**
 * The demo pod's statistics page: the same screen over its own sample games.
 * Its season switch reads the address and works the figures out in place, as
 * the real page reads them from the API.
 */
export function DemoStatsPage() {
  useDocumentTitle(`${DEMO_POD.name} statistics · demo · MTGPod`);
  const [searchParams] = useSearchParams();

  const allTime = useMemo(
    () => computePodStatistics({ players: DEMO_PLAYERS, games: DEMO_GAMES, includeNights: true }),
    [],
  );

  const asked = readSeasonParam(searchParams.get(SEASON_PARAM));
  // The demo opens on the season its pod page opens on, whatever the clock says; a season it never
  // played in falls back to the same one.
  const season = asked !== null && seasonIsKnown(allTime, asked) ? asked : DEMO_OPENING_SEASON;

  const statistics = useMemo(
    () =>
      season === ALL_SEASONS
        ? allTime
        : computePodStatistics({
            players: DEMO_PLAYERS,
            games: DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === season),
            includeNights: true,
          }),
    [season, allTime],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={podSkinStyle(DEMO_SKIN)}>
      <SiteHeader
        account={false}
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/demo">Open the pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: "Demo pod", to: "/demo" }, { label: "Statistics" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none md:text-6xl">Statistics</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          Sample data: the same statistics screen, worked out from the demo pod&rsquo;s own made-up games.
        </p>

        <div className="mt-4">
          <PodStatisticsView
            statistics={statistics}
            allTime={allTime}
            season={season}
            players={DEMO_PLAYERS}
            playerHref={(playerId) => demoPlayerHref(DEMO_PLAYERS, playerId)}
            podAccent={DEMO_SKIN.accent}
          />
        </div>
      </main>

      <SiteFooter>
        <p>
          Sample data: {DEMO_GAMES.length} made-up games for {DEMO_POD.name}. Nothing here is saved, and every figure
          comes from the same rules a real pod uses.
        </p>
      </SiteFooter>
    </div>
  );
}
