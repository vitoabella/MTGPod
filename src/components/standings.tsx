import { useMemo, useState } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { Hint } from "@/components/hint";
import { PlayerName } from "@/components/player-preview";
import { RateBar } from "@/components/rate-bar";
import { SectionHeading } from "@/components/section-heading";
import { ACCENT_BORDER, ACCENT_TEXT } from "@/lib/pod-skin";
import { initialsFor } from "@/lib/pod-view";
import { RANKING_HINT, STANDINGS_NAME, standingsCaption } from "@/lib/standings-view";
import { cn } from "@/lib/utils";
import type { Standing } from "@shared/stats";

type SortKey = "wins" | "rate";

type Sort = {
  key: SortKey;
  direction: "asc" | "desc";
};

type StandingsProps = {
  standings: readonly Standing[];
  selectedPlayerId: string | null;
  unseenPlayerIds: ReadonlySet<string>;
  flashPlayerId: string | null;
  onSelectPlayer: (playerId: string) => void;
  /** What a screen reader calls the table, such as "Leaderboard for this season". */
  caption?: string;
};

const HEADER_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function Standings({
  standings,
  selectedPlayerId,
  unseenPlayerIds,
  flashPlayerId,
  onSelectPlayer,
  caption = standingsCaption(false),
}: StandingsProps) {
  // No column sort until one is pressed: the table opens in rank order, which
  // is the Wilson score's order rather than the Wins column's.
  const [sort, setSort] = useState<Sort | null>(null);

  const rows = useMemo(() => {
    if (!sort) return [...standings];
    const sorted = [...standings];
    sorted.sort((a, b) => {
      const difference = sort.key === "wins" ? a.wins - b.wins : a.rate - b.rate;
      return sort.direction === "asc" ? difference : -difference;
    });
    return sorted;
  }, [standings, sort]);

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current?.key === key
        ? { key, direction: current.direction === "desc" ? "asc" : "desc" }
        : { key, direction: "desc" },
    );
  }

  function sortMark(key: SortKey) {
    if (sort?.key !== key) return null;
    return (
      <span
        aria-hidden="true"
        className={cn(
          "ml-1 inline-block size-0 border-x-[4px] border-x-transparent",
          sort.direction === "desc" ? "border-t-[5px] border-t-current" : "border-b-[5px] border-b-current",
        )}
      />
    );
  }

  return (
    <section aria-labelledby="standings-heading">
      <SectionHeading id="standings-heading">{STANDINGS_NAME}</SectionHeading>

      {rows.length === 0 ? (
        <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
          No players on the roster yet. Standings appear as names are added.
        </p>
      ) : (
        <table className="mt-4 w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b-2 border-foreground">
              <th scope="col" className={cn(HEADER_LABEL, "w-9 pb-2 pr-2 md:w-20")}>
                <span className="flex flex-wrap items-center gap-x-1.5">
                  Rank
                  <Hint label="How the ranking works">{RANKING_HINT}</Hint>
                </span>
              </th>
              <th scope="col" className={cn(HEADER_LABEL, "pb-2 pr-2")}>
                Player
              </th>
              <th
                scope="col"
                aria-sort={sort?.key === "wins" ? (sort.direction === "desc" ? "descending" : "ascending") : "none"}
                className={cn(HEADER_LABEL, "w-12 pb-2 pr-3 text-right md:w-20")}
              >
                <button type="button" className="whitespace-nowrap hover:text-foreground" onClick={() => toggleSort("wins")}>
                  Wins
                  {sortMark("wins")}
                </button>
              </th>
              <th
                scope="col"
                aria-sort={sort?.key === "rate" ? (sort.direction === "desc" ? "descending" : "ascending") : "none"}
                className={cn(HEADER_LABEL, "w-[4.5rem] pb-2 text-right md:w-40")}
              >
                <button type="button" className="whitespace-nowrap hover:text-foreground" onClick={() => toggleSort("rate")}>
                  Win rate
                  {sortMark("rate")}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const selected = selectedPlayerId === row.player.id;
              const dimmed = selectedPlayerId !== null && !selected;
              const unseen = unseenPlayerIds.has(row.player.id);

              return (
                <tr
                  key={`${row.player.id}${flashPlayerId === row.player.id ? "-flash" : ""}`}
                  className={cn(
                    "border-b-2 border-border align-middle last:border-b-0",
                    dimmed && "opacity-40",
                    flashPlayerId === row.player.id && "motion-safe:animate-score-flash",
                  )}
                >
                  <td className="py-3 pl-0 pr-2 align-middle">
                    <span
                      className={cn(
                        "font-display text-4xl leading-none md:text-5xl",
                        row.rank === 1 ? ACCENT_TEXT : "text-foreground",
                      )}
                    >
                      {row.rank}
                    </span>
                  </td>

                  <td className="py-3 pr-2 align-middle">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <PlayerName
                        playerId={row.player.id}
                        className="text-base font-bold uppercase tracking-wide"
                      />
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSelectPlayer(row.player.id)}
                        aria-label={`Highlight ${row.player.name}'s games`}
                        title={`Highlight ${row.player.name}'s games`}
                        className={cn(
                          "border border-border px-1.5 font-display text-[15px] leading-5 text-ink-soft hover:border-foreground hover:text-foreground",
                          selected && cn(ACCENT_BORDER, "text-foreground"),
                        )}
                      >
                        {initialsFor(row.player.name)}
                      </button>
                      {unseen && (
                        <>
                          <span aria-hidden="true" className="inline-block size-2 bg-amber" />
                          <span className="sr-only">Won a game you have not seen</span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] text-ink-soft">
                      <CommanderLabel
                        card={row.player.commander}
                        size={26}
                        showPips
                        className="min-w-0"
                        nameClassName="text-ink-soft"
                      />
                      <span className="text-ink-faint">
                        {row.games} {row.games === 1 ? "game" : "games"}
                      </span>
                    </div>
                  </td>

                  <td className="py-3 pr-3 text-right align-middle">
                    <span className="font-display text-3xl leading-none md:text-4xl">{row.wins}</span>
                  </td>

                  <td className="py-3 align-middle">
                    <div className="flex flex-col items-end gap-1 md:flex-row md:items-center md:justify-end md:gap-2">
                      <RateBar value={row.rate} />
                      <span className="text-[15px] text-ink-soft">{Math.round(row.rate * 100)}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
