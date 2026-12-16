import { Link } from "react-router";

import { CommanderLabel } from "@/components/commander-label";
import { RateBar } from "@/components/rate-bar";
import { SectionHeading } from "@/components/section-heading";
import { bracketShortLabel } from "@/lib/brackets";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { formatGameDate } from "@/lib/pod-view";
import { seasonLabel } from "@/lib/season-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary } from "@shared/api";
import type { PodStatistics } from "@shared/stats";
import { topPartners } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const TH = "border-b-2 border-foreground py-1.5 pr-3 text-left text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const TD = "border-b-2 border-border py-2 pr-3 align-top text-[15px]";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** A count drawn as whole cells, with the number beside it. */
function GameCells({ games }: { games: number }) {
  const shown = Math.min(games, 40);
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-flex flex-wrap items-end gap-px">
        {Array.from({ length: shown }, (_, index) => (
          <span key={index} className="h-3 w-1.5 bg-foreground" />
        ))}
        {games > shown ? <span className="ml-1 text-[13px] text-ink-faint">+{games - shown}</span> : null}
      </span>
      <span className="text-[13px] text-ink-soft">
        {games} {games === 1 ? "game" : "games"}
      </span>
    </span>
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

type PodStatisticsViewProps = {
  statistics: PodStatistics;
  players: readonly PlayerSummary[];
  playerHref: (playerId: string) => string;
};

/**
 * The detailed statistics page: every season, commander, pairing, turn, bracket,
 * turn 1 Sol Ring, run of wins and night. `nights` is null for an outsider on a
 * private pod, and those rows are left out rather than printed as zero.
 */
export function PodStatisticsView({ statistics, players, playerHref }: PodStatisticsViewProps) {
  const nights = statistics.nights;
  const showNights = statistics.seasons.some((season) => season.gameNights !== null);
  const partners = topPartners(
    statistics.headToHead.map((pair) => ({
      first: pair.first,
      second: pair.second,
      games: pair.games,
    })),
  );

  const nameLink = (player: { id: string; name: string }) => (
    <Link
      to={playerHref(player.id)}
      className="font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
    >
      {player.name}
    </Link>
  );

  return (
    <div className="space-y-10">
      <section aria-labelledby="stats-seasons">
        <SectionHeading id="stats-seasons">Seasons</SectionHeading>
        {statistics.seasons.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No games recorded yet.</p>
        ) : (
          <>
            <ul aria-label="Each season's figures" className="mt-3 border-t-2 border-border sm:hidden">
              {statistics.seasons.map((season) => (
                <li key={season.seasonId} className="border-b-2 border-border py-2">
                  <p className="text-base">{seasonLabel(season.seasonId)}</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
                    {season.games} {season.games === 1 ? "game" : "games"}
                    {showNights && season.gameNights !== null
                      ? ` · ${season.gameNights} ${season.gameNights === 1 ? "night" : "nights"}`
                      : ""}{" "}
                    · {season.winners} {season.winners === 1 ? "winner" : "winners"} · average turn{" "}
                    {season.averageTurn === null ? "not recorded" : season.averageTurn.toFixed(1)} · bracket{" "}
                    {season.averageBracket === null ? "not recorded" : season.averageBracket.toFixed(1)}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-3 hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Season
                    </th>
                    <th scope="col" className={TH}>
                      Games
                    </th>
                    {showNights ? (
                      <th scope="col" className={TH}>
                        Game nights
                      </th>
                    ) : null}
                    <th scope="col" className={TH}>
                      Winners
                    </th>
                    <th scope="col" className={TH}>
                      Average turn
                    </th>
                    <th scope="col" className={TH}>
                      Average bracket
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {statistics.seasons.map((season) => (
                    <tr key={season.seasonId}>
                      <td className={cn(TD, "whitespace-nowrap")}>{seasonLabel(season.seasonId)}</td>
                      <td className={TD}>{season.games}</td>
                      {showNights ? (
                        <td className={TD}>{season.gameNights === null ? "—" : season.gameNights}</td>
                      ) : null}
                      <td className={TD}>{season.winners}</td>
                      <td className={TD}>
                        {season.averageTurn === null ? "Not recorded" : season.averageTurn.toFixed(1)}
                      </td>
                      <td className={TD}>
                        {season.averageBracket === null ? "Not recorded" : season.averageBracket.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {statistics.seasons.length > 0 && !showNights ? (
          <p className="mt-2 text-[13px] text-ink-faint">
            Game nights stay with this pod&rsquo;s owner and members on a private pod.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="stats-commanders">
        <SectionHeading id="stats-commanders">Commanders</SectionHeading>
        {statistics.commanders.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No commander has been recorded at a table yet.</p>
        ) : (
          <ul className="mt-3 border-t-2 border-border">
            {statistics.commanders.map((line) => (
              <li
                key={line.commander.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b-2 border-border py-2.5"
              >
                <CommanderLabel card={line.commander} size={26} className="min-w-0 flex-1" nameClassName="text-base" />
                <span className="shrink-0 text-[15px] text-ink-soft">
                  {line.wins} {line.wins === 1 ? "win" : "wins"} in {line.games}{" "}
                  {line.games === 1 ? "game" : "games"}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <RateBar value={line.rate} />
                  <span className="text-[13px] text-ink-soft">{percent(line.rate)}</span>
                </span>
                <span className="flex w-full flex-wrap items-center gap-x-2 text-[13px] text-ink-faint">
                  Played by
                  {line.playerIds.map((id) => {
                    const player = players.find((candidate) => candidate.id === id);
                    return player ? (
                      <Link key={id} to={playerHref(id)} className="underline underline-offset-4 hover:text-foreground">
                        {player.name}
                      </Link>
                    ) : null;
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="stats-head-to-head">
        <SectionHeading id="stats-head-to-head">Head to head</SectionHeading>
        {statistics.headToHead.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No two players have shared a table yet.</p>
        ) : (
          <>
            <ul aria-label="Each pair's record" className="mt-3 border-t-2 border-border sm:hidden">
              {statistics.headToHead.map((pair) => (
                <li key={`${pair.first.id}-${pair.second.id}`} className="border-b-2 border-border py-2">
                  <p className="text-[15px]">
                    {nameLink(pair.first)} <span className="text-ink-faint">and</span> {nameLink(pair.second)}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-soft">
                    {pair.games} {pair.games === 1 ? "game" : "games"} together · {pair.firstWins} to {pair.secondWins}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-3 hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Pair
                    </th>
                    <th scope="col" className={TH}>
                      Games together
                    </th>
                    <th scope="col" className={TH}>
                      Wins
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {statistics.headToHead.map((pair) => (
                    <tr key={`${pair.first.id}-${pair.second.id}`}>
                      <td className={TD}>
                        {nameLink(pair.first)} <span className="text-ink-faint">and</span> {nameLink(pair.second)}
                      </td>
                      <td className={TD}>{pair.games}</td>
                      <td className={cn(TD, "whitespace-nowrap")}>
                        {pair.firstWins} <span className="text-ink-faint">to</span> {pair.secondWins}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="stats-played-with">
        <SectionHeading id="stats-played-with">Played most with</SectionHeading>
        {partners.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No shared games yet.</p>
        ) : (
          <ul className="mt-3 border-t-2 border-border">
            {partners.map((entry) => (
              <li
                key={entry.player.id}
                className="flex flex-wrap items-baseline justify-between gap-x-3 border-b-2 border-border py-2 text-[15px]"
              >
                <span>{nameLink(entry.player)}</span>
                <span className="text-ink-soft">
                  with {nameLink(entry.partner)} · {entry.games} {entry.games === 1 ? "game" : "games"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-x-8 gap-y-10 md:grid-cols-2">
        <section aria-labelledby="stats-turns" className="min-w-0">
          <SectionHeading id="stats-turns">How long games run</SectionHeading>
          {statistics.turns.length === 0 ? (
            <p className="mt-3 text-[15px] text-ink-soft">No game has recorded its turn yet.</p>
          ) : (
            <ul aria-label="Games by the turn they ended on" className="mt-3 border-t-2 border-border">
              {statistics.turns.map((line) => (
                <li key={line.turns} className="flex flex-wrap items-center gap-x-3 border-b-2 border-border py-2">
                  <span className="w-16 shrink-0 text-[15px] text-ink-soft">Turn {line.turns}</span>
                  <GameCells games={line.games} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="stats-brackets" className="min-w-0">
          <SectionHeading id="stats-brackets">Brackets</SectionHeading>
          <ul aria-label="Games by bracket" className="mt-3 border-t-2 border-border">
            {statistics.brackets.map((line) => (
              <li key={line.bracket} className="flex flex-wrap items-center gap-x-3 border-b-2 border-border py-2">
                <span className="w-28 shrink-0 text-[15px] text-ink-soft">{bracketShortLabel(line.bracket)}</span>
                <GameCells games={line.games} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="stats-sol-ring" className="min-w-0">
          <SectionHeading id="stats-sol-ring">Turn 1 Sol Ring</SectionHeading>
          {statistics.turnOneSolRing.length === 0 ? (
            <p className="mt-3 text-[15px] text-ink-soft">No turn 1 Sol Ring has been recorded yet.</p>
          ) : (
            <ul aria-label="Players by games with a turn 1 Sol Ring" className="mt-3 border-t-2 border-border">
              {statistics.turnOneSolRing.map((line) => (
                <li
                  key={line.player.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 border-b-2 border-border py-2 text-[15px]"
                >
                  <span>{nameLink(line.player)}</span>
                  <span className="text-ink-soft">
                    {line.games} {line.games === 1 ? "game" : "games"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="stats-runs" className="min-w-0">
          <SectionHeading id="stats-runs">Runs of wins</SectionHeading>
          {statistics.runs.length === 0 ? (
            <p className="mt-3 text-[15px] text-ink-soft">No run has reached two wins in a row yet.</p>
          ) : (
            <ul aria-label="Each player's longest run of wins" className="mt-3 border-t-2 border-border">
              {statistics.runs.map((run) => {
                const player = players.find((candidate) => candidate.id === run.playerId);
                return (
                  <li
                    key={run.playerId}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 border-b-2 border-border py-2 text-[15px]"
                  >
                    <span>{player ? nameLink(player) : run.playerId}</span>
                    <span className="text-ink-soft">
                      {run.wins} {run.wins === 1 ? "win" : "wins"} in a row
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {nights ? (
        <div className="grid gap-x-8 gap-y-10 md:grid-cols-2">
          <section aria-labelledby="stats-nights" className="min-w-0">
            <SectionHeading id="stats-nights">Busiest nights</SectionHeading>
            {nights.busiest.length === 0 ? (
              <p className="mt-3 text-[15px] text-ink-soft">No games recorded yet.</p>
            ) : (
              <ul aria-label="Nights with the most games" className="mt-3 border-t-2 border-border">
                {nights.busiest.map((night) => (
                  <li
                    key={night.playedOn}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 border-b-2 border-border py-2 text-[15px]"
                  >
                    <time dateTime={night.playedOn}>
                      {formatGameDate(night.playedOn)}, {night.playedOn.slice(0, 4)}
                    </time>
                    <span className="text-ink-soft">
                      {night.games} {night.games === 1 ? "game" : "games"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="stats-weekday" className="min-w-0">
            <SectionHeading id="stats-weekday">Favorite weekday</SectionHeading>
            {nights.favoriteWeekday ? (
              <p className="mt-3 text-[15px]">
                <span className={cn("font-display text-4xl leading-none", ACCENT_TEXT)}>
                  {WEEKDAYS[nights.favoriteWeekday.weekday] ?? "Unknown"}
                </span>
                <span className="mt-1 block text-ink-soft">
                  {nights.favoriteWeekday.nights}{" "}
                  {nights.favoriteWeekday.nights === 1 ? "night" : "nights"} of play
                </span>
              </p>
            ) : (
              <p className="mt-3 text-[15px] text-ink-soft">No nights of play yet.</p>
            )}
          </section>
        </div>
      ) : null}

      <p className={LABEL}>Every figure on this page covers every season.</p>
    </div>
  );
}
