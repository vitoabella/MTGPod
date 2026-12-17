import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerProfile } from "@/components/player-profile";
import { PodBanner } from "@/components/pod-banner";
import { SectionPill } from "@/components/section-pill";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA } from "@/lib/demo";
import { demoPlayerHref as demoPlayerHrefIn, demoPublicProfilePathForPlayer } from "@/lib/player-links";
import { podBannerFigures } from "@/lib/pod-banner-view";
import { playerAccent } from "@/lib/player-page-view";
import { accentStyle, podSkinOf } from "@/lib/pod-skin";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { TrophyAwardEvent } from "@shared/api";
import { computePlayerOverview } from "@shared/stats";
import { STANDINGS_NAME } from "@/lib/standings-view";
import { PLAYER_PAGE_SECTIONS } from "@/lib/section-pill";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

export function DemoPlayerPage() {
  const params = useParams<{ playerId: string }>();
  const playerId = params.playerId ?? "";
  const player = DEMO_PLAYERS.find((candidate) => candidate.id === playerId);
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);
  const reducedMotion = useReducedMotion();
  const figures = useMemo(() => podBannerFigures(DEMO_PLAYERS, podSkinOf(DEMO_POD)), []);

  const overview = useMemo(
    () => (player ? computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES) : null),
    [player],
  );

  useDocumentTitle(player ? `${player.name} · demo · MTGPod` : "Demo player · MTGPod");

  const demoPlayerHref = (id: string) => demoPlayerHrefIn(DEMO_PLAYERS, id);

  if (!player || !overview) {
    return (
      <MissingScreen title="No demo player at this address" account={false}>
        <p>
          The demo pod has six players, and none of them uses that address. The names on its standings and game log lead
          to their own profiles or their demo pages.
        </p>
        <p>
          <Link to="/demo" className="underline underline-offset-4 hover:text-foreground">
            Open the demo pod
          </Link>{" "}
          to start again.
        </p>
      </MissingScreen>
    );
  }

  // A claimed demo name leads to its demo public profile, as a real claimed name does.
  const profilePath = demoPublicProfilePathForPlayer(player);
  if (profilePath) return <Navigate to={profilePath} replace />;

  return (
    <div
      className="flex min-h-dvh flex-col bg-background text-foreground"
      style={accentStyle(playerAccent(player, podSkinOf(DEMO_POD)))}
    >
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
            <Link to="/demo">Open the demo pod</Link>
          </Button>
        }
      />

      <SectionPill sections={PLAYER_PAGE_SECTIONS} />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 py-8 pl-4 pr-13 md:py-12 md:pl-6 md:pr-13 min-[960px]:pr-6">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: "Demo pod", to: "/demo" }, { label: player.name }]}
          className="mb-4"
        />
        <PodBanner
          scene={DEMO_POD.banner.scene}
          figures={figures}
          animate={!reducedMotion}
          name={DEMO_POD.name}
          className="border-2 border-border"
        />
        <PlayerProfile
          player={player}
          overview={overview}
          trophies={DEMO_TROPHY_DATA.response}
          trophyStatus="ready"
          trophyError=""
          onRetryTrophies={() => undefined}
          playerHref={demoPlayerHref}
          podAccent={podSkinOf(DEMO_POD).accent}
          onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
        />
      </main>

      <SiteFooter>
        <p>
          Sample data: {player.name}&rsquo;s demo record, worked out from the made-up pod&rsquo;s games. Nothing here is
          saved.
        </p>
      </SiteFooter>

      {awardsToPlay.length > 0 ? (
        <AwardScreen awards={awardsToPlay} players={DEMO_PLAYERS} onDone={() => setAwardsToPlay([])} />
      ) : null}
    </div>
  );
}
