import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PlayerPageEditor } from "@/components/player-page-editor";
import { PlayerProfile } from "@/components/player-profile";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playerPagePath } from "@/lib/claim-token";
import { readOwnerKey } from "@/lib/owner-key";
import { playerAccent } from "@/lib/player-page-view";
import { accentStyle, podSkinOf } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { PodAccess, PodSummary, PodTrophiesResponse, TrophyAwardEvent } from "@shared/api";
import type { PlayerOverview } from "@shared/stats";
import { STANDINGS_NAME } from "@/lib/standings-view";

type PlayerStatus = "loading" | "ready" | "missingPod" | "missingPlayer" | "error";

const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

export function PlayerPage() {
  const params = useParams<{ slug: string; playerId: string }>();
  const slug = params.slug ?? "";
  const playerId = params.playerId ?? "";
  const [ownerKey] = useState(() => (slug ? readOwnerKey(slug) : null));

  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);
  const [pod, setPod] = useState<PodSummary | null>(null);
  const [access, setAccess] = useState<PodAccess | null>(null);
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
        const [podResponse, statsResponse, accessResponse] = await Promise.all([
          api.getPod(slug, null, controller.signal),
          api.getPlayerStats(slug, playerId, controller.signal),
          api.getAccess(slug, ownerKey, controller.signal).catch(() => null),
        ]);
        if (controller.signal.aborted) return;
        setPod(podResponse.pod);
        setAccess(accessResponse);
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

  if (status === "loading" || status === "error" || !overview) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6">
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
  const skin = podSkinOf(pod);
  const canEditPage = Boolean(access && (access.canRecord || access.playerId === player.id));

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

      <main id="content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            { label: pod?.name ?? "Pod", to: podPath(slug) },
            { label: player.name },
          ]}
          className="mb-4"
        />
        <PlayerProfile
          player={player}
          overview={overview}
          skin={skin}
          trophies={trophies}
          trophyStatus={trophyStatus}
          trophyError={trophyError}
          onRetryTrophies={() => setTrophyReload((current) => current + 1)}
          playerHref={(id) => playerPagePath(slug, id)}
          onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
          editor={
            canEditPage ? (
              <PlayerPageEditor
                slug={slug}
                player={player}
                podAccent={skin.accent}
                mostPlayed={overview.commanders.map((line) => line.commander)}
                ownerKey={ownerKey}
                onSaved={(updated) =>
                  setOverview((current) => (current ? { ...current, player: updated } : current))
                }
              />
            ) : undefined
          }
        />
      </main>

      <SiteFooter>
        <p>MTGPod · {player.name}&rsquo;s record, kept season by season.</p>
      </SiteFooter>

      {awardsToPlay.length > 0 ? (
        <AwardScreen awards={awardsToPlay} players={[player]} onDone={() => setAwardsToPlay([])} />
      ) : null}
    </div>
  );
}
