import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";

import { AwardScreen } from "@/components/awards/award-screen";
import { ManaPips } from "@/components/mana-pips";
import { RateBar } from "@/components/rate-bar";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { ErrorPanel, LoadingPanel, MissingScreen } from "@/components/status-panels";
import { PlayerTrophyShelf } from "@/components/trophy-case";
import { Button } from "@/components/ui/button";
import { api, isApiRequestError, messageForError } from "@/lib/api";
import { playerPagePath } from "@/lib/claim-token";
import { colorsForPlayer, podPath } from "@/lib/pod-view";
import { seasonLabel } from "@/lib/season-view";
import { replayAward } from "@/lib/trophy-view";
import { useDocumentTitle } from "@/lib/use-document-title";
import { cn } from "@/lib/utils";
import type { PodSummary, PodTrophiesResponse, TrophyAwardEvent } from "@shared/api";
import type { PlayerOverview } from "@shared/stats";

type PlayerStatus = "loading" | "ready" | "missingPod" | "missingPlayer" | "error";

const HEADING = "font-display text-3xl leading-none md:text-4xl";
const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const NAV_LINK = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft hover:text-foreground";

export function PlayerPage() {
  const params = useParams<{ slug: string; playerId: string }>();
  const slug = params.slug ?? "";
  const playerId = params.playerId ?? "";

  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [pageError, setPageError] = useState("");
  const [reload, setReload] = useState(0);
  const [pod, setPod] = useState<PodSummary | null>(null);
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
        const [podResponse, statsResponse] = await Promise.all([
          api.getPod(slug, null, controller.signal),
          api.getPlayerStats(slug, playerId, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setPod(podResponse.pod);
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
  const commander = player.commander;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        nav={
          <>
            <Link to={`${podPath(slug)}#standings`} className={NAV_LINK}>
              Standings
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
        <p className={LABEL}>Player</p>
        <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
          <h1 className="font-display text-4xl leading-none break-words md:text-6xl">{player.name}</h1>
          {player.claimed ? (
            <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
              Claimed
            </span>
          ) : null}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
          <ManaPips colors={colorsForPlayer(player)} />
          <span className="min-w-0 break-words">{commander?.name ?? "No commander yet"}</span>
          {pod ? (
            <>
              <span aria-hidden="true">·</span>
              <Link to={podPath(slug)} className="underline underline-offset-4 hover:text-foreground">
                {pod.name}
              </Link>
            </>
          ) : null}
        </p>

        <section aria-label="This player's record" className="mt-7 grid gap-3 sm:grid-cols-3">
          <div className="border-2 border-border p-3">
            <p className={LABEL}>Games</p>
            <p className="mt-1 font-display text-5xl leading-none">{overview.games}</p>
          </div>
          <div className="border-2 border-border p-3">
            <p className={LABEL}>Wins</p>
            <p className="mt-1 font-display text-5xl leading-none text-gold">{overview.wins}</p>
          </div>
          <div className="border-2 border-border p-3">
            <p className={LABEL}>Win rate</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RateBar value={overview.rate} />
              <span className="text-[15px] text-ink-soft">{Math.round(overview.rate * 100)}%</span>
            </div>
          </div>
        </section>

        <div className="mt-9 grid gap-x-8 gap-y-9 md:grid-cols-2">
          <section aria-labelledby="player-seasons-heading" className="min-w-0">
            <h2 id="player-seasons-heading" className={HEADING}>
              Seasons
            </h2>
            {overview.seasons.length === 0 ? (
              <p className="mt-3 border-t-2 border-foreground pt-3 text-[15px] text-ink-soft">
                No games recorded for this name yet.
              </p>
            ) : (
              <ul aria-label="Seasons this player played" className="mt-3 border-t-2 border-foreground">
                {overview.seasons.map((line) => (
                  <li
                    key={line.seasonId}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
                  >
                    <span className="text-base">{seasonLabel(line.seasonId)}</span>
                    <span className="text-[15px] text-ink-soft">
                      {line.games} {line.games === 1 ? "game" : "games"} · {line.wins}{" "}
                      {line.wins === 1 ? "win" : "wins"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="player-partners-heading" className="min-w-0">
            <h2 id="player-partners-heading" className={HEADING}>
              Most shared table
            </h2>
            {overview.partners.length === 0 ? (
              <p className="mt-3 border-t-2 border-foreground pt-3 text-[15px] text-ink-soft">
                Nobody has shared a table with this name yet.
              </p>
            ) : (
              <ul aria-label="Players who shared a table most often" className="mt-3 border-t-2 border-foreground">
                {overview.partners.map((line) => (
                  <li
                    key={line.partner.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
                  >
                    <Link
                      to={playerPagePath(slug, line.partner.id)}
                      className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                    >
                      {line.partner.name}
                    </Link>
                    <span className="text-[15px] text-ink-soft">
                      {line.games} {line.games === 1 ? "game" : "games"} together
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-labelledby="player-commanders-heading" className="mt-9 min-w-0">
          <h2 id="player-commanders-heading" className={HEADING}>
            Commanders
          </h2>
          {overview.commanders.length === 0 ? (
            <p className="mt-3 border-t-2 border-foreground pt-3 text-[15px] text-ink-soft">
              No commander was recorded for these games.
            </p>
          ) : (
            <ul aria-label="Commanders this player used" className="mt-3 border-t-2 border-foreground">
              {overview.commanders.map((line) => (
                <li
                  key={line.commander.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-border py-2.5"
                >
                  <ManaPips colors={line.commander.colorIdentity} />
                  <span className={cn("min-w-0 flex-1 break-words text-base")}>{line.commander.name}</span>
                  <span className="text-[15px] text-ink-soft">
                    {line.wins} {line.wins === 1 ? "win" : "wins"} in {line.games}{" "}
                    {line.games === 1 ? "game" : "games"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {trophyStatus === "loading" ? (
          <p className="mt-9 border-2 border-border p-4 text-[15px] text-ink-soft">Loading the trophy case…</p>
        ) : trophyStatus === "error" ? (
          <div className="mt-9">
            <ErrorPanel
              title="The trophy case did not load"
              message={trophyError}
              onRetry={() => setTrophyReload((current) => current + 1)}
            />
          </div>
        ) : trophies ? (
          <PlayerTrophyShelf
            trophies={trophies}
            playerId={player.id}
            onReplay={(state) => setAwardsToPlay([replayAward(state, String(Date.now()))])}
          />
        ) : null}

        <p className="mt-8 text-[13px] leading-relaxed text-ink-faint">
          This page keeps its record across every season.{" "}
          <Link to={podPath(slug)} className="underline underline-offset-4 hover:text-foreground">
            Back to {pod?.name ?? "the pod"}
          </Link>
          .
        </p>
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
