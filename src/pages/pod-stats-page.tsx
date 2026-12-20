import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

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
import { useDocumentTitle } from "@/lib/use-document-title";
import type { PlayerSummary, PodStatistics, PodSummary } from "@shared/api";

type Status = "loading" | "ready" | "notFound" | "error";

/** The detailed statistics page for a real pod. Public, with its dates kept from an outsider on a private pod. */
export function PodStatsPage() {
  const params = useParams<{ podName: string }>();
  const podName = params.podName ?? "";
  // Either of the pod's keys opens a private pod's dates to this browser.
  const [ownerKey] = useState(() => (podName ? readPodKey(podName) : null));

  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [pod, setPod] = useState<PodSummary | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [statistics, setStatistics] = useState<PodStatistics | null>(null);

  useDocumentTitle(pod ? `${pod.name} statistics · MTGPod` : "Statistics · MTGPod");

  useEffect(() => {
    if (!podName) return;
    const controller = new AbortController();
    setStatus("loading");
    setError("");

    (async () => {
      try {
        const [podResponse, playersResponse, statisticsResponse] = await Promise.all([
          api.getPod(podName, ownerKey, controller.signal),
          api.getPlayers(podName, ownerKey, controller.signal),
          api.getStatistics(podName, ownerKey, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setPod(podResponse.pod);
        setPlayers(playersResponse.players);
        setStatistics(statisticsResponse.statistics);
        setStatus("ready");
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
  }, [podName, ownerKey, reload]);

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

  if (status === "loading" || status === "error" || !pod || !statistics) {
    return (
      <div className="flex min-h-dvh flex-col bg-background text-foreground">
        <SiteHeader />
        <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">
          {status === "error" ? (
            <ErrorPanel
              title="The statistics did not load"
              message={error}
              onRetry={() => setReload((current) => current + 1)}
            />
          ) : (
            <LoadingPanel label="Loading the statistics" note="Reading every season of this pod." />
          )}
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

        <div className="mt-7">
          <PodStatisticsView
            statistics={statistics}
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
