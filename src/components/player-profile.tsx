import { Link } from "react-router";

import { CommanderLabel } from "@/components/commander-label";
import { LevelTag } from "@/components/level-tag";
import { PlayerFace } from "@/components/player-face";
import { RateBar } from "@/components/rate-bar";
import { ErrorPanel } from "@/components/status-panels";
import { PlayerTrophyShelf } from "@/components/trophy-case";
import { ACCENT_TEXT, playerTagline, resolveAccent } from "@/lib/pod-skin";
import { seasonLabel } from "@/lib/season-view";
import { cn } from "@/lib/utils";
import { accountIdForDisplay } from "@shared/account-name";
import type { PlayerSummary, PodAccent, PodTrophiesResponse, TrophyState } from "@shared/api";
import type { PlayerOverview } from "@shared/stats";

const HEADING = "font-display text-3xl leading-none md:text-4xl";
const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FACT_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint";

type PlayerTrophyStatus = "loading" | "ready" | "error";

type PlayerProfileProps = {
  player: PlayerSummary;
  overview: PlayerOverview;
  trophies: PodTrophiesResponse | null;
  trophyStatus: PlayerTrophyStatus;
  trophyError: string;
  onRetryTrophies: () => void;
  playerHref: (playerId: string) => string;
  onReplay: (state: TrophyState) => void;
  /** The pod's accent, worn by the portrait when the player has chosen none of their own. */
  podAccent: PodAccent;
};

/**
 * The loaded player page body, under the pod's banner: who the name is and
 * everything the pod knows about it. Shared by a real pod and the demo pod.
 * The page around it wears the player's accent, or the pod's.
 */
export function PlayerProfile({
  player,
  overview,
  trophies,
  trophyStatus,
  trophyError,
  onRetryTrophies,
  playerHref,
  onReplay,
  podAccent,
}: PlayerProfileProps) {
  const commander = player.commander;
  const tagline = playerTagline(player);
  const progress = player.progress;

  return (
    <>
      <p className={cn(LABEL, "mt-5")}>Player</p>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
        <PlayerFace player={player} accent={resolveAccent(player.accent, podAccent)} className="mb-1" />
        <h1 className="font-display text-4xl leading-none break-words md:text-6xl">{player.name}</h1>
        <LevelTag progress={progress} />
        {player.claimed ? (
          <span className="border border-border px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft">
            Claimed
          </span>
        ) : null}
      </div>
      {tagline ? <p className="mt-2 max-w-[52ch] text-base leading-snug text-ink-soft">{tagline}</p> : null}
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-soft">
        <CommanderLabel
          card={commander}
          size={32}
          showManaCost
          className="min-w-0"
          nameClassName="text-[15px] text-ink-soft"
        />
      </p>

      {progress ? (
        <dl className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t-2 border-border pt-2 text-[15px] text-ink-soft">
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL}>Title</dt>
            <dd className="text-foreground">{progress.title}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL}>Experience</dt>
            <dd className="text-foreground">{progress.points.toLocaleString("en-US")}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className={FACT_LABEL}>Next level</dt>
            <dd>
              {progress.toNextLevel} to level {progress.level + 1}
            </dd>
          </div>
          {progress.accountId ? (
            <div className="flex items-baseline gap-1.5">
              <dt className={FACT_LABEL}>Account ID</dt>
              <dd className="break-all tracking-wide text-foreground">{accountIdForDisplay(progress.accountId)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <section aria-label="This player's record" className="mt-7 grid gap-3 sm:grid-cols-3">
        <div className="border-2 border-border p-3">
          <p className={LABEL}>Games</p>
          <p className="mt-1 font-display text-5xl leading-none">{overview.games}</p>
        </div>
        <div className="border-2 border-border p-3">
          <p className={LABEL}>Wins</p>
          <p className={cn("mt-1 font-display text-5xl leading-none", ACCENT_TEXT)}>{overview.wins}</p>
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
          <h2 id="player-seasons-heading" className={cn(HEADING, ACCENT_TEXT)}>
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
          <h2 id="player-partners-heading" className={cn(HEADING, ACCENT_TEXT)}>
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
                    to={playerHref(line.partner.id)}
                    className="inline-flex items-center gap-2 text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                  >
                    <PlayerFace player={line.partner} accent={resolveAccent(line.partner.accent, podAccent)} />
                    <span>{line.partner.name}</span>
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
        <h2 id="player-commanders-heading" className={cn(HEADING, ACCENT_TEXT)}>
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
                <CommanderLabel
                  card={line.commander}
                  size={30}
                  showManaCost
                  className="min-w-0 flex-1"
                  nameClassName="text-base"
                />
                <span className="shrink-0 text-[15px] text-ink-soft">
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
          <ErrorPanel title="The trophy case did not load" message={trophyError} onRetry={onRetryTrophies} />
        </div>
      ) : trophies ? (
        <PlayerTrophyShelf trophies={trophies} playerId={player.id} onReplay={onReplay} />
      ) : null}
    </>
  );
}
