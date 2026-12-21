import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { Board } from "@/components/board";
import { CommanderArt } from "@/components/commander-art";
import { CommanderName } from "@/components/commander-hover-card";
import { Hint } from "@/components/hint";
import { PlayerFace } from "@/components/player-face";
import { PixelSelect } from "@/components/pixel-select";
import { SectionHeading } from "@/components/section-heading";
import { ScryfallCredit } from "@/components/scryfall-credit";
import { CellColumns, NightsStrip, OutlinedCells, type ColumnEntry } from "@/components/statistics-charts";
import { Button } from "@/components/ui/button";
import { bracketShortLabel } from "@/lib/brackets";
import { ACCENT_TEXT, resolveAccent } from "@/lib/pod-skin";
import { formatGameDate } from "@/lib/pod-view";
import { seasonLabel, seasonNumber } from "@/lib/season-view";
import { playTap } from "@/lib/sound";
import {
  COMMANDERS_SORT_PARAM,
  PLAYERS_SORT_PARAM,
  RANK_SORT_OPTIONS,
  SEASON_PARAM,
  compareRanked,
  readRankSort,
  type RankedRecord,
} from "@/lib/statistics-view";
import { cn } from "@/lib/utils";
import { ALL_SEASONS, type PlayerSummary, type PodAccent } from "@shared/api";
import { currentSeason } from "@shared/season";
import type { PodStatistics, SeasonStatistics } from "@shared/stats";
import { topPartners } from "@shared/stats";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";
const FAINT = "text-[13px] leading-snug text-ink-faint";
/** A quiet label inside a board's name bar, in the ink of the bar it stands on. */
const BAR_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em]";
/** The focus ring of a control that stands on a gold name bar, where the cream ring would not show. */
const BAR_FOCUS = "focus-visible:outline-[var(--pod-accent-ink)]";
const EMPTY = "mt-4 border-2 border-border bg-(--surface) p-4 text-[15px] text-ink-soft";
/**
 * A board keeps its panel down to its frame when it stands beside a taller
 * one. Its window is the frame's only child. (Its class name cannot be named
 * in the selector: Tailwind reads an underscore there as a space.)
 */
const BOARD = "flex flex-col [&>*]:flex-1";
/** The commanders shown before the visitor asks for all of them. */
const COMMANDERS_SHOWN = 6;
/** What the Wilson score is, for whoever wonders why a lower rate can rank higher. */
const RANKING_HINT =
  "Commanders and players are ranked by the Wilson score, a careful estimate of the win rate that gives a short record less credit. That way a strong start cannot outrank a longer record.";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const HEAD_TO_HEAD_PARAM = "pair";

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/**
 * The two players the head to head section compares, from the page's address.
 * Names the pod no longer has are ignored, so a stale link falls back to the
 * fresh picker.
 */
function readHeadToHeadPair(params: URLSearchParams, players: readonly PlayerSummary[]): string[] {
  const known = new Set(players.map((player) => player.id));
  const ids = (params.get(HEAD_TO_HEAD_PARAM) ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => known.has(id));
  return [...new Set(ids)].slice(0, 2);
}

/** Choosing a player: the first two stand, and a third replaces the first of them. */
function chooseHeadToHeadPlayer(chosen: readonly string[], id: string): string[] {
  if (chosen.includes(id)) return [...chosen];
  if (chosen.length < 2) return [...chosen, id];
  return [chosen[1] ?? id, id];
}

/**
 * Writes the two players chosen into the address in place, keeping anything
 * else there. One chosen player is kept too, so the picker survives a reload
 * on its way to a pair; a link with two opens the section on their record.
 */
function writeHeadToHeadPair(params: URLSearchParams, ids: readonly string[]): void {
  if (ids.length > 0) params.set(HEAD_TO_HEAD_PARAM, ids.join(","));
  else params.delete(HEAD_TO_HEAD_PARAM);
}

/** A season's name on the strip: its number and its span on the calendar. Season 0 is named by its year. */
function seasonTitle(seasonId: string): { title: string; span: string | null } {
  const number = seasonNumber(seasonId);
  return number === null ? { title: seasonLabel(seasonId), span: null } : { title: `Season ${number}`, span: seasonLabel(seasonId) };
}

/** The season a line of words covers, for a phrase such as "9 games this season". */
function scopeWords(season: string): string {
  return season === ALL_SEASONS ? "over every season" : "this season";
}

type PodStatisticsViewProps = {
  /** The figures for the season on show. */
  statistics: PodStatistics;
  /** The same figures over every season: the season strip is drawn from them, and each rate and column stands against their outline. */
  allTime: PodStatistics;
  /** The season on show: `ALL_SEASONS`, or a season id such as "2027-09". */
  season: string;
  players: readonly PlayerSummary[];
  playerHref: (playerId: string) => string;
  /** The pod's accent, worn by a portrait of a player who has chosen none of their own. */
  podAccent: PodAccent;
  /** True while another season's figures are being read: the chosen block holds an amber mark until they arrive. */
  pending?: boolean;
};

/**
 * The detailed statistics page. A strip of season blocks is its switch: each
 * block is as wide as its games, and the one chosen is the season every board
 * beneath is drawn for. A season's figures stand filled, with the same figure
 * over every season outlined beside them, so the season is read against the
 * pod's whole history. Commanders and players are ranked by the Wilson score,
 * as the leaderboard ranks them, and each of those boards can be sorted from
 * its name bar; the sort and the season live in the page's address. `nights`
 * is null for an outsider on a private pod, and those boards are left out
 * rather than printed as zero.
 */
export function PodStatisticsView({ statistics, allTime, season, players, playerHref, podAccent, pending = false }: PodStatisticsViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const nights = statistics.nights;
  // Nights are withheld only on a private pod, and a pod without games still shows its (empty) nights.
  const nightsWithheld = nights === null;
  // A season on show is drawn against every season together; over every season there is nothing to stand against.
  const againstAllTime = season !== ALL_SEASONS;
  const commandersSort = readRankSort(searchParams.get(COMMANDERS_SORT_PARAM));
  const playersSort = readRankSort(searchParams.get(PLAYERS_SORT_PARAM));
  const [showAllCommanders, setShowAllCommanders] = useState(false);

  const commanderRecords = statistics.commanders.map((line) => ({
    line,
    record: {
      name: line.commander.name,
      wins: line.wins,
      games: line.games,
      rate: line.rate,
      score: line.score,
    } satisfies RankedRecord,
  }));
  // The rank is the Wilson score's order whatever sort is on show, so a numeral stays with its row.
  const commanderRank = new Map(
    [...commanderRecords]
      .sort((first, second) => compareRanked("score")(first.record, second.record))
      .map((entry, index) => [entry.line.commander.id, index + 1]),
  );
  const byCommanders = compareRanked(commandersSort);
  const commanders = [...commanderRecords]
    .sort((first, second) => byCommanders(first.record, second.record))
    .map((entry) => entry.line);
  // The ranking shows six rows at a time. Another sort shows every row, so no rank is hidden behind Show all.
  // A name with no games has no record to rank, and says nothing rather than a row of zeros.
  const byPlayers = compareRanked(playersSort);
  const standings = statistics.standings
    .filter((row) => row.games > 0)
    .sort((first, second) => byPlayers(recordOf(first), recordOf(second)));
  const partners = topPartners(
    statistics.headToHead.map((pair) => ({ first: pair.first, second: pair.second, games: pair.games })),
  );
  const bracketsRecorded =
    statistics.brackets.some((line) => line.games > 0) || allTime.brackets.some((line) => line.games > 0);

  /** The same commander's rate over every season, for the outline beside a season's rate. */
  const commanderReference = (commanderId: string): number | undefined =>
    againstAllTime ? allTime.commanders.find((entry) => entry.commander.id === commanderId)?.rate : undefined;
  /** The same player's rate over every season. */
  const playerReference = (playerId: string): number | undefined =>
    againstAllTime ? allTime.standings.find((entry) => entry.player.id === playerId)?.rate : undefined;

  function writeAddress(change: (next: URLSearchParams) => void) {
    playTap();
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        change(next);
        return next;
      },
      { replace: true },
    );
  }

  function chooseSeason(seasonId: string) {
    if (seasonId !== season) writeAddress((next) => next.set(SEASON_PARAM, seasonId));
  }

  /** The ranking is the page's own order, so it leaves no trace in a shared link. */
  function setSort(param: string, sort: string) {
    writeAddress((next) => {
      if (sort === "score") next.delete(param);
      else next.set(param, sort);
    });
  }

  const pairIds = readHeadToHeadPair(searchParams, players);
  const pair = pairIds.flatMap((id) => {
    const player = players.find((candidate) => candidate.id === id);
    return player ? [player] : [];
  });
  const pairFirst = pair[0];
  const pairSecond = pair[1];
  const pairLine =
    pairFirst && pairSecond
      ? statistics.headToHead.find((line) => {
          const ids = [line.first.id, line.second.id];
          return ids.includes(pairFirst.id) && ids.includes(pairSecond.id);
        })
      : undefined;
  // The visitor's first choice reads first, whatever order the pair is listed in.
  const firstWins = pairLine ? (pairLine.first.id === pairFirst?.id ? pairLine.firstWins : pairLine.secondWins) : 0;
  const secondWins = pairLine ? (pairLine.first.id === pairFirst?.id ? pairLine.secondWins : pairLine.firstWins) : 0;
  const neitherWins = pairLine ? pairLine.games - firstWins - secondWins : 0;

  const player = (id: string) => players.find((candidate) => candidate.id === id);

  /** A player's portrait and name, leading to their page. */
  const playerLink = (target: PlayerSummary, className?: string) => (
    <Link
      to={playerHref(target.id)}
      className={cn("inline-flex min-w-0 items-center gap-2 hover:underline hover:underline-offset-4", className)}
    >
      <PlayerFace player={target} accent={resolveAccent(target.accent, podAccent)} />
      <span className="min-w-0 break-words font-bold uppercase tracking-wide">{target.name}</span>
    </Link>
  );

  const firstNight = nights?.calendar[0];
  const lastNight = nights?.calendar.at(-1);
  const running = currentSeason().id;
  const seasonName = season === ALL_SEASONS ? "every season" : seasonTitle(season).title;

  return (
    <div>
      <Board id="stats-seasons" className={BOARD}>
        <SectionHeading
          bar
          as="h2"
          size="h3"
          id="stats-seasons-heading"
          emblem="seasons"
          actions={
            <>
              <span className={BAR_LABEL}>
                <span className="hidden md:inline">Each block is as wide as its games · </span>Press one to follow it
              </span>
              {againstAllTime ? (
                // What a filled figure and an outline stand for, drawn once where every board can be seen from.
                <span className={cn(BAR_LABEL, "inline-flex items-center gap-3 bg-(--surface) px-2 py-1 text-foreground")}>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="inline-block h-3 w-2 bg-foreground" />
                    This season
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="inline-block h-3 w-2 border-2 border-ink-soft" />
                    Every season
                  </span>
                </span>
              ) : null}
            </>
          }
        >
          Seasons
        </SectionHeading>
        <ul aria-label="Choose the season every figure covers" className="mt-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
          <li className="md:shrink-0 md:basis-40">
            <SeasonBlock
              chosen={season === ALL_SEASONS}
              pending={pending}
              onChoose={() => chooseSeason(ALL_SEASONS)}
              title="All time"
              span={null}
              games={allTime.seasons.reduce((sum, known) => sum + known.games, 0)}
              gameNights={
                nightsWithheld ? null : allTime.seasons.reduce((sum, known) => sum + (known.gameNights ?? 0), 0)
              }
              winners={allTime.standings.filter((row) => row.wins > 0).length}
              averageTurn={null}
            />
          </li>
          {[...allTime.seasons].reverse().map((known: SeasonStatistics) => {
            const { title, span } = seasonTitle(known.seasonId);
            return (
              // A block starts at the narrowest width its name fits in, and takes a share of the rest by its games.
              <li key={known.seasonId} className="md:min-w-28 md:basis-0" style={{ flexGrow: known.games }}>
                <SeasonBlock
                  chosen={season === known.seasonId}
                  pending={pending}
                  onChoose={() => chooseSeason(known.seasonId)}
                  title={title}
                  span={[span, known.seasonId === running ? "running now" : null].filter(Boolean).join(" · ") || null}
                  games={known.games}
                  gameNights={known.gameNights}
                  winners={known.winners}
                  averageTurn={known.averageTurn}
                />
              </li>
            );
          })}
        </ul>
      </Board>

      <div className="mt-6 grid gap-6 xl:grid-cols-2 xl:gap-y-10">
        <Board id="stats-commanders" className={BOARD}>
          <SectionHeading
            bar
            as="h2"
            size="h3"
            id="stats-commanders-heading"
            actions={
              <SortField
                id="stats-commanders-sort"
                label="Sort commanders by"
                value={commandersSort}
                onChange={(sort) => setSort(COMMANDERS_SORT_PARAM, sort)}
              />
            }
          >
            Commanders
          </SectionHeading>
          {commanders.length === 0 ? (
            <p className={EMPTY}>No commander has been recorded at a table yet.</p>
          ) : (
            <>
              <ol aria-labelledby="stats-commanders-heading" className="mt-4 border-t-2 border-foreground">
                {(commandersSort !== "score" || showAllCommanders ? commanders : commanders.slice(0, COMMANDERS_SHOWN)).map((line) => (
                  <li
                    key={line.commander.id}
                    className="grid grid-cols-[2rem_4rem_minmax(0,1fr)_auto] items-center gap-x-3 border-b-2 border-border py-2 md:grid-cols-[2.5rem_4rem_minmax(0,1fr)_auto]"
                  >
                    <RankPlace place={commanderRank.get(line.commander.id) ?? 0} />
                    <CommanderName card={line.commander} triggerClassName="block shrink-0">
                      <CommanderArt card={line.commander} artWidth={48} />
                    </CommanderName>
                    <span className="min-w-0">
                      <CommanderName card={line.commander} nameClassName="font-bold" />
                      <span className={cn("mt-1 flex flex-wrap items-center gap-x-4 gap-y-1", FAINT)}>
                        <RateWithOutline rate={line.rate} reference={commanderReference(line.commander.id)} />
                        <span className="inline-flex items-center gap-2">
                          <span>Played by</span>
                          {line.playerIds.map((id) => {
                            const pilot = player(id);
                            return pilot ? (
                              <Link
                                key={id}
                                to={playerHref(id)}
                                aria-label={pilot.name}
                                className="inline-flex min-h-11 min-w-11 items-center justify-center p-1.5 hover:underline hover:underline-offset-4 md:min-h-0 md:min-w-0 md:p-0"
                              >
                                <PlayerFace player={pilot} accent={resolveAccent(pilot.accent, podAccent)} />
                              </Link>
                            ) : null;
                          })}
                        </span>
                      </span>
                    </span>
                    <span className="justify-self-end">
                      <span className="font-display text-2xl leading-none text-ink-soft">
                        {line.wins}/{line.games}
                      </span>
                      <span className="sr-only">
                        : {line.wins} {line.wins === 1 ? "win" : "wins"} in {line.games} {line.games === 1 ? "game" : "games"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
              {commandersSort === "score" && commanders.length > COMMANDERS_SHOWN ? (
                <Button
                  variant="pixel-outline"
                  className="mt-3 h-11 px-2 text-[13px] md:h-10"
                  onClick={() => setShowAllCommanders((shown) => !shown)}
                >
                  {showAllCommanders ? "Show the first six" : `Show all ${commanders.length} commanders`}
                </Button>
              ) : null}
              <ScryfallCredit className="mt-3" />
            </>
          )}
        </Board>

        <Board id="stats-players" className={BOARD}>
          <SectionHeading
            bar
            as="h2"
            size="h3"
            id="stats-players-heading"
            actions={
              <SortField
                id="stats-players-sort"
                label="Sort players by"
                value={playersSort}
                onChange={(sort) => setSort(PLAYERS_SORT_PARAM, sort)}
              />
            }
          >
            Players
          </SectionHeading>
          {standings.length === 0 ? (
            <p className={EMPTY}>No games recorded yet.</p>
          ) : (
            <ol aria-labelledby="stats-players-heading" className="mt-4 border-t-2 border-foreground">
              {standings.map((row) => (
                <li
                  key={row.player.id}
                  className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b-2 border-border py-1.5 md:grid-cols-[2.5rem_minmax(0,1fr)_3.5rem_9rem]"
                >
                  <RankPlace place={row.rank} />
                  {playerLink(row.player)}
                  <span className="whitespace-nowrap">
                    <span className="font-display text-2xl leading-none text-ink-soft">
                      {row.wins}/{row.games}
                    </span>
                    <span className="sr-only">
                      : {row.wins} {row.wins === 1 ? "win" : "wins"} in {row.games} {row.games === 1 ? "game" : "games"}
                    </span>
                  </span>
                  <RateWithOutline
                    rate={row.rate}
                    reference={playerReference(row.player.id)}
                    className="col-start-2 col-span-2 md:col-start-4 md:col-span-1"
                  />
                </li>
              ))}
            </ol>
          )}
          <p className={cn(LABEL, standings.length === 0 ? "mt-4" : "mt-6")}>Head to head · choose two</p>
          {players.length < 2 ? (
            <p className="mt-2 text-[15px] text-ink-soft">No two players have shared a table yet.</p>
          ) : (
            <>
              <ul aria-label="Choose two players to compare" className="mt-3 flex flex-wrap gap-2">
                {players.map((candidate) => {
                  const chosen = pairIds.includes(candidate.id);
                  return (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        aria-pressed={chosen}
                        aria-label={`${candidate.name}, ${chosen ? "chosen" : "not chosen"}`}
                        onClick={() =>
                          writeAddress((next) =>
                            writeHeadToHeadPair(next, chooseHeadToHeadPlayer(pairIds, candidate.id)),
                          )
                        }
                        className={cn(
                          "flex w-[4.5rem] flex-col items-center gap-1.5 border-2 px-1.5 pb-1.5 pt-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                          chosen ? "border-gold bg-gold/10" : "border-border hover:border-foreground",
                        )}
                      >
                        <PlayerFace player={candidate} accent={resolveAccent(candidate.accent, podAccent)} />
                        <span aria-hidden="true" className="w-full break-words text-[13px] leading-tight text-ink-soft">
                          {candidate.name}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {pairFirst && pairSecond ? (
                <div className="mt-4 flex w-fit max-w-full items-center gap-2 sm:gap-3">
                  <PlayerFace player={pairFirst} accent={resolveAccent(pairFirst.accent, podAccent)} className="shrink-0" />
                  <div className="min-w-48 flex-1 border-x-2 border-border px-2 text-center text-[15px] leading-snug sm:px-3">
                    {pairLine ? (
                      <>
                        <p className="break-words">
                          <span className="font-bold uppercase tracking-wide">{pairFirst.name}</span> won {firstWins}
                        </p>
                        <p className="break-words text-ink-soft">
                          <span className="font-bold uppercase tracking-wide">{pairSecond.name}</span> won {secondWins}
                        </p>
                        <p className="break-words text-ink-soft">Neither won {neitherWins}</p>
                        <p className={cn("mt-1", FAINT)}>
                          {pairLine.games} {pairLine.games === 1 ? "game" : "games"} with both at the table{" "}
                          {scopeWords(season)}
                        </p>
                      </>
                    ) : (
                      <p className="text-ink-soft">No games with both at the table {scopeWords(season)}.</p>
                    )}
                  </div>
                  <PlayerFace player={pairSecond} accent={resolveAccent(pairSecond.accent, podAccent)} className="shrink-0" />
                </div>
              ) : (
                <p className="mt-3 text-[15px] text-ink-soft">Choose two players to compare them.</p>
              )}
            </>
          )}
        </Board>

        <Board id="stats-turns" className={BOARD}>
          <SectionHeading bar as="h2" size="h3" id="stats-turns-heading" emblem="swords">
            How long games run
          </SectionHeading>
          {statistics.turns.length === 0 && allTime.turns.length === 0 ? (
            <p className={EMPTY}>No game has recorded its turn yet.</p>
          ) : (
            <div className="mt-4">
              <CellColumns
                label="Games by the turn they ended on"
                entries={[...new Set([...statistics.turns, ...allTime.turns].map((line) => line.turns))]
                  .sort((first, second) => first - second)
                  .map((turns) =>
                    countedColumn({
                      key: String(turns),
                      name: `Turn ${turns}`,
                      label: String(turns),
                      value: statistics.turns.find((line) => line.turns === turns)?.games ?? 0,
                      reference: againstAllTime ? (allTime.turns.find((line) => line.turns === turns)?.games ?? 0) : null,
                      unit: "games",
                      season,
                    }),
                  )}
              />
              <p className={cn("mt-2", FAINT)}>Turn the game ended on</p>
            </div>
          )}
        </Board>

        {nights ? (
          <Board id="stats-nights" className={BOARD}>
            <SectionHeading
              bar
              as="h2"
              size="h3"
              id="stats-nights-heading"
              emblem="moon"
              actions={
                nights.favoriteWeekday ? (
                  <span className={BAR_LABEL}>
                    {WEEKDAYS[nights.favoriteWeekday.weekday]} · {nights.favoriteWeekday.nights} of {nights.calendar.length} nights
                  </span>
                ) : undefined
              }
            >
              <Hint
                label="How a night's figure is worked out"
                className={BAR_FOCUS}
                content="A night is measured by the turns played at all of its tables added together: a game's turns times the players at its table. A game with no recorded turn counts as none."
              >
                Busiest nights
              </Hint>
            </SectionHeading>
            {nights.calendar.length === 0 || !firstNight || !lastNight ? (
              <p className={EMPTY}>No games recorded yet.</p>
            ) : (
              <div className="mt-4">
                <NightsStrip nights={nights.calendar} />
                <div className={cn("mt-2 flex justify-between", FAINT)}>
                  <time dateTime={firstNight.playedOn}>{formatGameDate(firstNight.playedOn)}</time>
                  <time dateTime={lastNight.playedOn}>{formatGameDate(lastNight.playedOn)}</time>
                </div>
                <ol aria-label="The busiest nights" className="mt-4 border-t-2 border-foreground">
                  {nights.busiest.slice(0, 3).map((night) => (
                    <li
                      key={night.playedOn}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b-2 border-border py-2 text-[15px]"
                    >
                      <time dateTime={night.playedOn}>
                        {formatGameDate(night.playedOn)}, {night.playedOn.slice(0, 4)}
                      </time>
                      <span className="text-ink-soft">
                        <span className="font-display text-2xl leading-none text-foreground">{night.turns}</span>{" "}
                        {night.turns === 1 ? "turn" : "turns"} · {night.games} {night.games === 1 ? "game" : "games"}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Board>
        ) : null}

        <Board id="stats-brackets" className={BOARD}>
          <SectionHeading bar as="h2" size="h3" id="stats-brackets-heading" emblem="bracket">
            Brackets
          </SectionHeading>
          {bracketsRecorded ? (
            <div className="mt-4">
              <CellColumns
                label="Games by bracket"
                entries={statistics.brackets.map((line) =>
                  countedColumn({
                    key: String(line.bracket),
                    name: `Bracket ${line.bracket}, ${bracketShortLabel(line.bracket)}`,
                    label: String(line.bracket),
                    value: line.games,
                    reference: againstAllTime
                      ? (allTime.brackets.find((entry) => entry.bracket === line.bracket)?.games ?? 0)
                      : null,
                    unit: "games",
                    season,
                  }),
                )}
              />
              <p className={cn("mt-2", FAINT)}>
                1 {bracketShortLabel(1)} · 5 {bracketShortLabel(5)}
              </p>
            </div>
          ) : (
            <p className={EMPTY}>No game has recorded its bracket yet.</p>
          )}
        </Board>

        {nights ? (
          <Board id="stats-weekday" className={BOARD}>
            <SectionHeading bar as="h2" size="h3" id="stats-weekday-heading" emblem="star">
              Favorite weekday
            </SectionHeading>
            {nights.favoriteWeekday ? (
              <div className="mt-4">
                <CellColumns
                  label="Nights by weekday"
                  entries={nights.weekdays.map((tally) => ({
                    key: String(tally.weekday),
                    name: WEEKDAYS[tally.weekday] ?? "Unknown",
                    label: WEEKDAY_SHORT[tally.weekday] ?? "?",
                    value: tally.nights,
                    reference: againstAllTime
                      ? (allTime.nights?.weekdays.find((entry) => entry.weekday === tally.weekday)?.nights ?? 0)
                      : null,
                    detail: `${tally.nights} ${tally.nights === 1 ? "night" : "nights"} of play ${scopeWords(season)}`,
                    highlight: tally.weekday === nights.favoriteWeekday?.weekday,
                  }))}
                />
                <p className="mt-3">
                  <span className={cn("font-display text-4xl leading-none", ACCENT_TEXT)}>
                    {WEEKDAYS[nights.favoriteWeekday.weekday] ?? "Unknown"}
                  </span>
                  <span className="mt-1 block text-ink-soft">
                    {nights.favoriteWeekday.nights} {nights.favoriteWeekday.nights === 1 ? "night" : "nights"} of play{" "}
                    {scopeWords(season)}
                  </span>
                </p>
              </div>
            ) : (
              <p className={EMPTY}>No nights of play yet.</p>
            )}
          </Board>
        ) : null}

        <Board id="stats-sol-ring" className={BOARD}>
          <SectionHeading bar as="h2" size="h3" id="stats-sol-ring-heading" emblem="winner">
            Turn 1 Sol Ring
          </SectionHeading>
          {statistics.turnOneSolRing.length === 0 ? (
            <p className={EMPTY}>No turn 1 Sol Ring has been recorded yet.</p>
          ) : (
            <ul aria-labelledby="stats-sol-ring-heading" className="mt-4 border-t-2 border-foreground">
              {statistics.turnOneSolRing.map((line) => (
                <li
                  key={line.player.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b-2 border-border py-2 text-[15px]"
                >
                  {playerLink(line.player)}
                  <span className="text-ink-soft">
                    {line.games} {line.games === 1 ? "game" : "games"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Board>

        <Board id="stats-runs" className={BOARD}>
          <SectionHeading bar as="h2" size="h3" id="stats-runs-heading" emblem="on-a-roll">
            Runs of wins
          </SectionHeading>
          {statistics.runs.length === 0 ? (
            <p className={EMPTY}>No run has reached two wins in a row {scopeWords(season)}.</p>
          ) : (
            <ul aria-labelledby="stats-runs-heading" className="mt-4 border-t-2 border-foreground">
              {statistics.runs.map((run) => {
                const runner = player(run.playerId);
                return (
                  <li
                    key={run.playerId}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b-2 border-border py-2 text-[15px]"
                  >
                    {runner ? playerLink(runner) : run.playerId}
                    <span className="text-ink-soft">
                      <span className="font-display text-2xl leading-none text-foreground">{run.wins}</span>{" "}
                      {run.wins === 1 ? "win" : "wins"} in a row
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Board>

        <Board id="stats-played-with" className={cn(BOARD, "xl:col-span-2")}>
          <SectionHeading bar as="h2" size="h3" id="stats-played-with-heading" emblem="links">
            Played most with
          </SectionHeading>
          {partners.length === 0 ? (
            <p className={EMPTY}>No shared games {scopeWords(season)}.</p>
          ) : (
            <ul
              aria-labelledby="stats-played-with-heading"
              className="mt-4 grid border-t-2 border-foreground md:grid-cols-2 md:gap-x-10"
            >
              {partners.map((entry) => (
                <li
                  key={entry.player.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b-2 border-border py-2 text-[15px]"
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {playerLink(entry.player)}
                    <span className="text-ink-soft">with</span>
                    {playerLink(entry.partner)}
                  </span>
                  <span className="text-ink-soft">
                    {entry.games} {entry.games === 1 ? "game" : "games"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Board>
      </div>

      <p className={cn("mt-10", LABEL)}>
        Every figure on this page covers {seasonName}.
        {nightsWithheld ? " Game nights stay with this pod's owner and members on a private pod." : ""}
      </p>
    </div>
  );
}

/** The record a player's standing and a commander's line share, for sorting them alike. */
function recordOf(row: { player: { name: string }; wins: number; games: number; rate: number; score: number }): RankedRecord {
  return { name: row.player.name, wins: row.wins, games: row.games, rate: row.rate, score: row.score };
}

/** A row's place, gold at the first. */
function RankPlace({ place }: { place: number }) {
  return <span className={cn("font-display text-2xl leading-none", place === 1 && "text-gold")}>{place}</span>;
}

/** A win rate as cells, the outline of every season's rate beside it, and the percentage in words. */
function RateWithOutline({ rate, reference, className }: { rate: number; reference: number | undefined; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <OutlinedCells value={rate} reference={reference} />
      <span className="text-[13px] text-ink-soft">{percent(rate)}</span>
      {reference !== undefined ? <span className="sr-only">{percent(reference)} over every season</span> : null}
    </span>
  );
}

/** One column of a counted figure, with the card that says what it stands for. */
function countedColumn({
  key,
  name,
  label,
  value,
  reference,
  unit,
  season,
}: {
  key: string;
  name: string;
  label: string;
  value: number;
  reference: number | null;
  unit: "games" | "nights";
  season: string;
}): ColumnEntry {
  return {
    key,
    name,
    label,
    value,
    reference,
    detail: `${value} ${value === 1 ? unit.slice(0, -1) : unit} ${scopeWords(season)}${
      reference !== null ? ` · ${reference} over every season` : ""
    }`,
  };
}

/** One season on the strip: as wide as its games, and pressed to make it the season every board covers. */
function SeasonBlock({
  chosen,
  pending,
  onChoose,
  title,
  span,
  games,
  gameNights,
  winners,
  averageTurn,
}: {
  chosen: boolean;
  pending: boolean;
  onChoose: () => void;
  title: string;
  /** The season's span on the calendar, or a note such as "running now". */
  span: string | null;
  games: number;
  gameNights: number | null;
  winners: number;
  averageTurn: number | null;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onChoose}
      className={cn(
        "@container relative flex h-full w-full flex-col justify-between gap-2 border-2 p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        chosen ? "border-gold bg-gold/10" : "border-border hover:border-foreground",
      )}
    >
      {chosen ? <span aria-hidden="true" className={cn("absolute left-2 top-2 h-2 w-2 bg-gold", pending && "bg-amber")} /> : null}
      <span className="block">
        <span className={cn("block font-display text-2xl leading-tight", chosen ? "text-foreground" : "text-ink-soft")}>
          {title}
        </span>
        {span ? <span className={cn("block", FAINT)}>{span}</span> : null}
      </span>
      {/* The games stand inline with the other figures, so a wide block keeps them on one line. The winners and
          the average turn show only where the block is wide enough for them: a narrow block wraps, and the tallest
          block sets the height of the whole strip. */}
      <span className="flex items-baseline gap-1.5">
        <span className="font-display text-4xl leading-none">{games}</span>
        <span className={FAINT}>
          {games === 1 ? "game" : "games"}
          {gameNights !== null ? ` · ${gameNights} ${gameNights === 1 ? "night" : "nights"}` : ""}
          <span className="hidden @[13rem]:inline">
            {" "}
            · {winners} {winners === 1 ? "winner" : "winners"}
            {averageTurn !== null ? ` · turn ${averageTurn.toFixed(1)}` : ""}
          </span>
        </span>
      </span>
    </button>
  );
}

/** The sort field in a ranked board's name bar: one of the five orders, kept in the page's address. */
function SortField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (sort: string) => void }) {
  return (
    <span className="flex items-center gap-2">
      <Hint
        label="How the ranking works"
        className={cn(BAR_LABEL, BAR_FOCUS, "decoration-[var(--pod-accent-ink)] hover:decoration-[var(--pod-accent-ink)]")}
        content={RANKING_HINT}
      >
        Sort
      </Hint>
      <PixelSelect
        id={id}
        ariaLabel={label}
        value={value}
        options={RANK_SORT_OPTIONS}
        onChange={onChange}
        className="w-40"
        fieldClassName={cn(
          BAR_FOCUS,
          "h-8 min-h-0 justify-between border-[var(--pod-accent-ink)] bg-transparent px-2 text-[13px] font-bold uppercase tracking-[0.08em] text-[var(--pod-accent-ink)] hover:border-[var(--pod-accent-ink)] focus-visible:border-[var(--pod-accent-ink)]",
        )}
      />
    </span>
  );
}
