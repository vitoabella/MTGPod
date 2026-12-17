import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerProfile } from "@/components/player-profile";
import { PodBanner } from "@/components/pod-banner";
import { SectionPill } from "@/components/section-pill";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playerHrefInPod, publicProfilePathForPlayer } from "@/lib/player-links";
import { podBannerFigures } from "@/lib/pod-banner-view";
import { playerAccent } from "@/lib/player-page-view";
import { accentStyle, podSkinOf } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { STANDINGS_NAME } from "@/lib/standings-view";
import { PLAYER_PAGE_SECTIONS } from "@/lib/section-pill";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { PlayerSummary, PodSummary, PodTrophiesResponse, TrophyAwardEvent } from "@shared/api";
import type { PlayerOverview } from "@shared/stats";

type PlayerStatus = "loading" | "ready" | "missingPod" | "missingPlayer" | "error";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

/**
 * A roster name's page in one pod: the pod's banner, then everything the pod
 * knows about that name over every season. It is public, even for a private
 * pod, and read-only: the person behind a claimed name changes their line and
 * accent on My profile.
 */
export function PlayerPage() {
  const params = useParams<{ slug: string; playerId: string }>();
  const slug = params.slug ?? "";
  const playerId = params.playerId ?? "";
  const reducedMotion = useReducedMotion();

  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);
  const [pod, setPod] = useState<PodSummary | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [overview, setOverview] = useState<PlayerOverview | null>(null);
  const [trophies, setTrophies] = useState<PodTrophiesResponse | null>(null);
  const [trophyStatus, setTrophyStatus] = useState<"loading" | "ready" | "error">("loading");
  const [trophyError, setTrophyError] = useState("");
  const [trophyReload, setTrophyReload] = useState(0);
  const [awardsToPlay, setAwardsToPlay] = useState<TrophyAwardEvent[]>([]);

  useDocumentTitle(overview ? `${overview.player.name} · MTGPod` : "Player · MTGPod");

  useEffect(() => {
    if (!slug || !playerId) return;
    const controller = new AbortController();
    setStatus("loading");
    setPageError("");

    (async () => {
      try {
        // The roster comes along for the pod's banner, which opens the page.
        const [podResponse, statsResponse, playersResponse] = await Promise.all([
          api.getPod(slug, null, controller.signal),
          api.getPlayerStats(slug, playerId, controller.signal),
          api.getPlayers(slug, null, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setPod(podResponse.pod);
        setPlayers(playersResponse.players);
        setOverview(statsResponse.stats);
        setStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(error) && error.code === "not_found") {
          // The API does not say which half was missing; read the pod to name the screen.
          try {
            const podResponse = await api.getPod(slug, null, controller.signal);
            if (controller.signal.aborted) return;
            setPod(podResponse.pod);
            setStatus("missingPlayer");
          } catch (podError) {
            if (controller.signal.aborted) return;
            setStatus(
              isApiRequestError(podError) && podError.code === "not_found" ? "missingPod" : "error",
            );
            setPageError(messageForError(podError));
          }
          return;
        }
        setPageError(messageForError(error));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [slug, playerId, reload]);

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

  if (status === "missingPod") {
    return (
      <MissingScreen>
        <p>
          Nothing lives at <span className="break-all text-foreground">{slug}</span>. Check the pod link you were given,
          or start a pod of your own.
        </p>
      </MissingScreen>
    );
  }

  if (status === "missingPlayer") {
    return (
      <MissingScreen title="No player at this address">
        <p>
          {pod ? `${pod.name} has no player with that address.` : "That pod has no player with that address."} The
          roster may have changed since the link was made.
        </p>
        <p>
          <Link to={podPath(slug)} className="underline underline-offset-4 hover:text-foreground">
            Open the pod
          </Link>{" "}
          to see who plays there now.
        </p>
      </MissingScreen>
    );
  }

  if (status === "loading" || status === "error" || !overview || !pod) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-4xl px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="This player did not load"
              message={pageError}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading the player" note="Reading every game this name was part of." />
          )}
        </main>
      </div>
    );
  }

  const player = overview.player;
  // A claimed name belongs to an account, whose one page is its public profile.
  // This pod's page now stands only for a name nobody has claimed.
  const profilePath = publicProfilePathForPlayer(player);
  if (profilePath) return <Navigate to={profilePath} replace />;
  const skin = podSkinOf(pod);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={accentStyle(playerAccent(player, skin))}>
      <SiteHeader
        nav={
          <>
            <Link to={`${podPath(slug)}#standings`} className={NAV_LINK}>
              {STANDINGS_NAME}
            </Link>
            <Link to={`${podPath(slug)}#games`} className={NAV_LINK}>
              Games
            </Link>
          </>
        }
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to={podPath(slug)}>Open the pod</Link>
          </Button>
        }
      />

      <SectionPill sections={PLAYER_PAGE_SECTIONS} />

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 py-8 pl-4 pr-13 md:py-12 md:pl-6 md:pr-13 min-[960px]:pr-6">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            { label: pod.name, to: podPath(slug) },
            { label: player.name },
          ]}
          className="mb-4"
        />
        <PodBanner
          scene={pod.banner.scene}
          figures={podBannerFigures(players, skin)}
          animate={!reducedMotion}
          name={pod.name}
          className="border-2 border-border"
        />
        <PlayerProfile
          player={player}
          overview={overview}
          trophies={trophies}
          trophyStatus={trophyStatus}
          trophyError={trophyError}
          onRetryTrophies={() => setTrophyReload((current) => current + 1)}
          playerHref={(id) => playerHrefInPod(players, slug, id)}
          podAccent={skin.accent}
          onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
        />
      </main>

      <SiteFooter>
        <p>MTGPod · {player.name}&rsquo;s record in {pod.name}, kept season by season.</p>
      </SiteFooter>

      {awardsToPlay.length > 0 ? (
        <AwardScreen awards={awardsToPlay} players={players.length > 0 ? players : [player]} onDone={() => setAwardsToPlay([])} />
      ) : null}
    </div>
  );
}
