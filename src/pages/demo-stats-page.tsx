import { useMemo } from "react";
import { Link } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PodStatisticsView } from "@/components/statistics-view";
import { NAV_LINK, SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD } from "@/lib/demo";
import { demoPlayerHref } from "@/lib/player-links";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { useDocumentTitle } from "@/lib/use-document-title";
import { computePodStatistics } from "@shared/stats";
import { STANDINGS_NAME } from "@/lib/standings-view";

const DEMO_SKIN = podSkinOf(DEMO_POD);

/** The demo pod's statistics page: the same screen over its own sample games. */
export function DemoStatsPage() {
  useDocumentTitle("Thursday Night Pod statistics · demo · MTGPod");

  const statistics = useMemo(
    () => computePodStatistics({ players: DEMO_PLAYERS, games: DEMO_GAMES, includeNights: true }),
    [],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={podSkinStyle(DEMO_SKIN)}>
      <SiteHeader
        account={false}
        nav={
          <>
            <Link to="/demo#standings" className={NAV_LINK}>
              {STANDINGS_NAME}
            </Link>
            <Link to="/demo#games" className={NAV_LINK}>
              Games
            </Link>
            <Link to="/demo#trophies" className={NAV_LINK}>
              Trophies
            </Link>
          </>
        }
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

        <div className="mt-7">
          <PodStatisticsView
            statistics={statistics}
            players={DEMO_PLAYERS}
            playerHref={(playerId) => demoPlayerHref(DEMO_PLAYERS, playerId)}
            podAccent={DEMO_SKIN.accent}
          />
        </div>
      </main>

      <SiteFooter>
        <p>
          Sample data: {DEMO_GAMES.length} made-up games for Thursday Night Pod. Nothing here is saved, and every figure
          comes from the same rules a real pod uses.
        </p>
      </SiteFooter>
    </div>
  );
}
