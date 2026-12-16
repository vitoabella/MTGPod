import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel } from "@/components/status-panels";
import { Button } from "@/components/ui/button";
import { api, messageForError } from "@/lib/api";
import {
  LEADERBOARD_MIN_GAMES,
  PODS_BOARD_NAME,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
  type LeaderboardScope,
} from "@/lib/leaderboard-view";
import { podPath } from "@/lib/pod-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import type { LeaderboardResponse } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const HEADER = "pb-2 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NUMBER = "font-display text-2xl leading-none md:text-3xl";

const SCOPE_BUTTON =
  "min-h-11 border-2 px-3 text-[13px] font-bold uppercase tracking-[0.06em] md:min-h-10";

export function LeaderboardPage() {
  const [scope, setScope] = useState<LeaderboardScope>("all");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [response, setResponse] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useDocumentTitle(`${PODS_BOARD_NAME} · MTGPod`);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");

    (async () => {
      try {
        const result = await api.getLeaderboard(scope, controller.signal);
        if (controller.signal.aborted) return;
        setResponse(result);
        setStatus("ready");
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(messageForError(requestError));
        setStatus("error");
      }
    })();

    return () => controller.abort();
  }, [scope, reload]);

  const seasonText = leaderboardScopeLabel(scope, response?.seasonId ?? null);
  const pods = response?.pods ?? [];

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        action={
          <Button variant="pixel-outline" size="lg" className="h-11 px-3 md:h-10" asChild>
            <Link to="/demo">Demo pod</Link>
          </Button>
        }
      />

      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-6 md:py-12">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: PODS_BOARD_NAME }]} className="mb-4" />
        <h1 className="font-display text-4xl leading-none md:text-6xl">{PODS_BOARD_NAME}</h1>
        <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">
          Pods ranked by their own trophy points across every game and season. The points their players hold sit in a
          separate column, for information only; a pod&rsquo;s points never include its players&apos; points.
        </p>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-y-2 border-foreground py-3">
          <div>
            <p className={LABEL}>Scope</p>
            <div role="group" aria-label="Board scope" className="mt-1.5 flex flex-wrap gap-2">
              {(["all", "season"] as const).map((option) => {
                const selected = scope === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setScope(option)}
                    className={cn(
                      SCOPE_BUTTON,
                      selected
                        ? "border-gold bg-gold/10 text-foreground"
                        : "border-border text-ink-soft hover:border-foreground hover:text-foreground",
                    )}
                  >
                    {option === "all" ? "All time" : "This season"}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[15px] text-ink-soft">{seasonText}</p>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-ink-faint">
          Only pods with at least {LEADERBOARD_MIN_GAMES} recorded games are listed. A pod enters the board from its
          fifth game.
        </p>

        {status === "loading" ? (
          <div className="mt-5">
            <LoadingPanel label="Reading the board" note="Adding up every pod's trophies." />
          </div>
        ) : status === "error" ? (
          <div className="mt-5">
            <ErrorPanel
              title="The board did not load"
              message={error}
              onRetry={() => setReload((current) => current + 1)}
            />
          </div>
        ) : pods.length === 0 ? (
          <div className="mt-5 border-2 border-border p-5">
            <h2 className="font-display text-2xl leading-none md:text-3xl">No pods on the board yet</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed text-ink-soft">{leaderboardEmptyNote(scope)}</p>
          </div>
        ) : (
          <>
            <ul aria-label="Pod board" className="mt-5 border-t-2 border-foreground sm:hidden">
              {pods.map((entry) => (
                <li key={entry.pod.slug} className="border-b-2 border-border py-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "w-8 shrink-0 font-display text-4xl leading-none",
                        entry.rank === 1 ? "text-gold" : "text-foreground",
                      )}
                    >
                      {entry.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={podPath(entry.pod.slug)}
                        className="break-words text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                      >
                        {entry.pod.name}
                      </Link>
                      <p className="mt-1 text-[13px] leading-snug text-ink-faint">
                        {entry.pod.isPrivate ? "Private pod" : "Public pod"} · {entry.players}{" "}
                        {entry.players === 1 ? "player" : "players"}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] text-ink-soft">
                        <span>
                          <span className="font-display text-2xl leading-none text-foreground">
                            {entry.points.toLocaleString("en-US")}
                          </span>{" "}
                          pod points
                        </span>
                        <span>{entry.playerPoints.toLocaleString("en-US")} player points</span>
                        <span>{entry.games} games</span>
                        <span>{entry.trophies} trophies</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-5 hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Pods ranked by their own trophy points, {seasonText.toLowerCase()}
              </caption>
              <thead>
                <tr className="border-b-2 border-foreground">
                  <th scope="col" className={cn(HEADER, "w-8 pr-1")}>
                    Rank
                  </th>
                  <th scope="col" className={HEADER}>
                    Pod
                  </th>
                  <th scope="col" className={cn(HEADER, "w-14 pr-1 text-right md:w-20")}>
                    Pod points
                  </th>
                  <th scope="col" className={cn(HEADER, "w-20 pr-1 text-right md:w-24")}>
                    Players&apos; points
                  </th>
                  <th scope="col" className={cn(HEADER, "w-12 pr-1 text-right md:w-16")}>
                    Games
                  </th>
                  <th scope="col" className={cn(HEADER, "w-16 text-right md:w-20")}>
                    Trophies
                  </th>
                </tr>
              </thead>
              <tbody>
                {pods.map((entry) => (
                  <tr key={entry.pod.slug} className="border-b-2 border-border last:border-b-0">
                    <td className="py-3 pr-1 align-top">
                      <span
                        className={cn(
                          "font-display text-4xl leading-none md:text-5xl",
                          entry.rank === 1 ? "text-gold" : "text-foreground",
                        )}
                      >
                        {entry.rank}
                      </span>
                    </td>
                    <td className="min-w-0 py-3 pr-2 align-top">
                      <Link
                        to={podPath(entry.pod.slug)}
                        className="break-words text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                      >
                        {entry.pod.name}
                      </Link>
                      <p className="mt-1 text-[13px] leading-snug text-ink-faint">
                        {entry.pod.isPrivate ? "Private pod" : "Public pod"} · {entry.players}{" "}
                        {entry.players === 1 ? "player" : "players"}
                        {entry.pod.tagline ? ` · ${entry.pod.tagline}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-1 text-right align-top">
                      <span className={NUMBER}>{entry.points.toLocaleString("en-US")}</span>
                    </td>
                    <td className="py-3 pr-1 text-right align-top">
                      <span className="text-[15px] text-ink-soft">
                        {entry.playerPoints.toLocaleString("en-US")}
                      </span>
                    </td>
                    <td className="py-3 pr-1 text-right align-top">
                      <span className="text-[15px] text-ink-soft">{entry.games}</span>
                    </td>
                    <td className="py-3 text-right align-top">
                      <span className="text-[15px] text-ink-soft">{entry.trophies}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </main>

      <SiteFooter>
        <p>
          MTGPod · Pods with {LEADERBOARD_MIN_GAMES} games or more, ranked by their own trophy points.{" "}
          <Link to="/" className="underline underline-offset-4 hover:text-foreground">
            Open a pod
          </Link>
          .
        </p>
      </SiteFooter>
    </div>
  );
}
