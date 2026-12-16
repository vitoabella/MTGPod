import { useMemo, useState } from "react";
import { Link } from "react-router";

import { ManaPips } from "@/components/mana-pips";
import { RateBar } from "@/components/rate-bar";
import { colorsForPlayer, initialsFor } from "@/lib/pod-view";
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
  /** Where a player's own page lives, when this pod has one. */
  playerHref?: (playerId: string) => string | null;
};

const HEADER_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function Standings({
  standings,
  selectedPlayerId,
  unseenPlayerIds,
  flashPlayerId,
  onSelectPlayer,
  playerHref,
}: StandingsProps) {
  const [sort, setSort] = useState<Sort>({ key: "wins", direction: "desc" });

  const rows = useMemo(() => {
    const sorted = [...standings];
    sorted.sort((a, b) => {
      const difference = sort.key === "wins" ? a.wins - b.wins : a.rate - b.rate;
      return sort.direction === "asc" ? difference : -difference;
    });
    return sorted;
  }, [standings, sort]);

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "desc" ? "asc" : "desc" }
        : { key, direction: "desc" },
    );
  }

  function sortMark(key: SortKey) {
    if (sort.key !== key) return null;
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
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="standings-heading" className="font-display text-3xl leading-none md:text-4xl">
          High scores
        </h2>
        <p className="text-[15px] text-ink-soft">
          Sorted by {sort.key === "wins" ? "wins" : "win rate"},{" "}
          {sort.direction === "desc" ? "high to low" : "low to high"}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
          No players on the roster yet. Standings appear as names are added.
        </p>
      ) : (
        <table className="mt-4 w-full border-collapse text-left">
          <caption className="sr-only">Standings for this season</caption>
          <thead>
            <tr className="border-b-2 border-foreground">
              <th scope="col" className={cn(HEADER_LABEL, "w-9 pb-2 pr-2 md:w-16")}>
                Rank
              </th>
              <th scope="col" className={cn(HEADER_LABEL, "pb-2 pr-2")}>
                Player
              </th>
              <th
                scope="col"
                aria-sort={sort.key === "wins" ? (sort.direction === "desc" ? "descending" : "ascending") : "none"}
                className={cn(HEADER_LABEL, "w-12 pb-2 pr-3 text-right md:w-20")}
              >
                <button type="button" className="whitespace-nowrap hover:text-foreground" onClick={() => toggleSort("wins")}>
                  Wins
                  {sortMark("wins")}
                </button>
              </th>
              <th
                scope="col"
                aria-sort={sort.key === "rate" ? (sort.direction === "desc" ? "descending" : "ascending") : "none"}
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
              const href = playerHref?.(row.player.id) ?? null;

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
                        row.rank === 1 ? "text-gold" : "text-foreground",
                      )}
                    >
                      {row.rank}
                    </span>
                  </td>

                  <td className="py-3 pr-2 align-middle">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {href ? (
                        <Link
                          to={href}
                          className="text-left text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                        >
                          {row.player.name}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onSelectPlayer(row.player.id)}
                          className={cn(
                            "text-left text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4",
                            selected && "underline decoration-2 underline-offset-4",
                          )}
                        >
                          {row.player.name}
                        </button>
                      )}
                      {href ? (
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onSelectPlayer(row.player.id)}
                          aria-label={`Highlight ${row.player.name}'s games`}
                          title={`Highlight ${row.player.name}'s games`}
                          className={cn(
                            "border border-border px-1.5 font-display text-[15px] leading-5 text-ink-soft hover:border-foreground hover:text-foreground",
                            selected && "border-gold text-foreground",
                          )}
                        >
                          {initialsFor(row.player.name)}
                        </button>
                      ) : (
                        <span className="border border-border px-1.5 font-display text-[15px] leading-5 text-ink-soft">
                          {initialsFor(row.player.name)}
                        </span>
                      )}
                      {unseen && (
                        <>
                          <span aria-hidden="true" className="inline-block size-2 bg-amber" />
                          <span className="sr-only">Won a game you have not seen</span>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] text-ink-soft">
                      <ManaPips colors={colorsForPlayer(row.player)} />
                      <span className="min-w-0 break-words">{row.player.commander?.name ?? "No commander yet"}</span>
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
