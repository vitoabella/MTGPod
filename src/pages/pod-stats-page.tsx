import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PodStatisticsView } from "@/components/statistics-view";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { readPodKey } from "@/lib/owner-key";
import { playerHrefInPod } from "@/lib/player-links";
import { podSkinOf, podSkinStyle } from "@/lib/pod-skin";
import { podPath } from "@/lib/pod-view";
import {
  SEASON_PARAM,
  defaultStatisticsSeason,
  readSeasonParam,
  seasonIsKnown,
} from "@/lib/statistics-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import type { PlayerSummary, PodStatistics, PodSummary } from "@shared/api";

type Status = "loading" | "ready" | "notFound" | "error";

/** The figures on screen, and the season the address asked for when they were read. */
type View = {
  requested: string | null;
  season: string;
  statistics: PodStatistics;
  allTime: PodStatistics;
};

/** The detailed statistics page for a real pod. Public, with its dates kept from an outsider on a private pod. */
export function PodStatsPage() {
  const params = useParams<{ podName: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const podName = params.podName ?? "";
  // Either of the pod's keys opens a private pod's dates to this browser.
  const [ownerKey] = useState(() => (podName ? readPodKey(podName) : null));
  // The season the address names, or null when it names none and the server chooses.
  const requested = readSeasonParam(searchParams.get(SEASON_PARAM));

  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [pod, setPod] = useState<PodSummary | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [view, setView] = useState<View | null>(null);
  // What is on screen, for the effect that reads the next season: it must not depend on the state it writes.
  const shown = useRef<View | null>(null);

  useDocumentTitle(pod ? `${pod.name} statistics · MTGPod` : "Statistics · MTGPod");

  useEffect(() => {
    if (!podName) return;
    // The figures on screen are the ones the address asks for: nothing is read again.
    if (shown.current?.requested === requested) return;
    const controller = new AbortController();
    const first = shown.current === null;
    if (first) setStatus("loading");
    setError("");

    /** Puts figures on screen and remembers which season they answer. */
    const show = (next: View) => {
      shown.current = next;
      setView(next);
    };

    (async () => {
      try {
        // The pod and its roster are read once; only the figures follow the season.
        const [statisticsResponse, podResponse, playersResponse] = await Promise.all([
          api.getStatistics(podName, requested, ownerKey, controller.signal),
          first ? api.getPod(podName, ownerKey, controller.signal) : Promise.resolve(null),
          first ? api.getPlayers(podName, ownerKey, controller.signal) : Promise.resolve(null),
        ]);
        if (controller.signal.aborted) return;

        if (podResponse) setPod(podResponse.pod);
        if (playersResponse) setPlayers(playersResponse.players);

        const answered = statisticsResponse.season;
        const seasonParam = (value: string) => {
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set(SEASON_PARAM, value);
              return next;
            },
            { replace: true },
          );
        };

        // A season the pod never played in cannot be shown: the page falls back to the season it opens on.
        if (!seasonIsKnown(statisticsResponse.allTime, answered)) {
          const fallback = defaultStatisticsSeason(statisticsResponse.allTime);
          seasonParam(fallback);
          // Nothing is kept for the season that was asked for, so the fallback is read next.
          if (shown.current) show({ ...shown.current, requested: "" });
          return;
        }

        show({
          // With no season in the address, the season the server chose is about to be written there.
          requested: requested ?? answered,
          season: answered,
          statistics: statisticsResponse.statistics,
          allTime: statisticsResponse.allTime,
        });
        setStatus("ready");
        if (requested === null) seasonParam(answered);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (isApiRequestError(caught) && caught.code === "not_found") {
          setStatus("notFound");
          return;
        }
        setError(messageForError(caught));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [podName, ownerKey, reload, requested, setSearchParams]);

  if (status === "notFound") {
    return (
      <MissingScreen>
        <p>
          Nothing lives at <span className="break-all text-foreground">{podName}</span>. Check the pod link you were given,
          or start a pod of your own.
        </p>
      </MissingScreen>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          <ErrorPanel title="The statistics did not load" message={error} onRetry={() => setReload((current) => current + 1)} />
        </main>
      </div>
    );
  }

  if (!pod || !view) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          <LoadingPanel label="Loading the statistics" note="Reading every season of this pod." />
        </main>
      </div>
    );
  }

  const skin = podSkinOf(pod);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground" style={podSkinStyle(skin)}>
      <SiteHeader
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to={podPath(podName)}>Open the pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, { label: pod.name, to: podPath(podName) }, { label: "Statistics" }]}
          className="mb-4"
        />
        <h1 className="font-display text-4xl leading-none break-words md:text-6xl">Statistics</h1>
        <p className="mt-2 text-[15px] text-ink-soft">
          Every season, commander, pairing, turn and night {pod.name} has recorded.
        </p>

        <div className="mt-4" aria-busy={view.requested !== requested}>
          <PodStatisticsView
            statistics={view.statistics}
            allTime={view.allTime}
            season={view.season}
            pending={view.requested !== requested}
            players={players}
            playerHref={(playerId) => playerHrefInPod(players, podName, playerId)}
            podAccent={skin.accent}
          />
        </div>
      </main>

      <SiteFooter>
        <p>
          MTGPod · {pod.name} · its whole history, season by season.{" "}
          {pod.isPrivate
            ? "This pod is private: its dates of play stay with its owner and members."
            : "This pod is public: anyone with the link can see every game."}
        </p>
      </SiteFooter>
    </div>
  );
}
