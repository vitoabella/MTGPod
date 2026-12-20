import { useMemo, useState, type ReactNode } from "react";

import { CommanderLabel } from "@/components/commander-label";
import { Hint } from "@/components/hint";
import { LevelTag } from "@/components/level-tag";
import { NameTag } from "@/components/name-tag";
import { PlayerFace } from "@/components/player-face";
import { PlayerName } from "@/components/player-preview";
import { RateBar } from "@/components/rate-bar";
import { resolveAccent, ACCENT_TEXT } from "@/lib/pod-skin";
import { RANKING_HINT, standingsCaption } from "@/lib/standings-view";
import { cn } from "@/lib/utils";
import type { PodAccent, PlayerSummary } from "@shared/api";
import type { Standing } from "@shared/stats";

type SortKey = "wins" | "rate";

type Sort = {
  key: SortKey;
  direction: "asc" | "desc";
};

type StandingsProps = {
  standings: readonly Standing[];
  unseenPlayerIds: ReadonlySet<string>;
  flashPlayerId: string | null;
  /** What a screen reader calls the table, such as "Leaderboard for this season". */
  caption?: string;
  /** The pod's accent, worn by a portrait of a player who has chosen none of their own. */
  podAccent: PodAccent;
  /**
   * What stands beside a name after its tags, for a page that offers
   * something there: a way to claim the name, or a mark that it is the
   * visitor's own. The demo draws nothing there.
   */
  besideName?: (player: PlayerSummary) => ReactNode;
};

const HEADER_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function Standings({
  standings,
  unseenPlayerIds,
  flashPlayerId,
  caption = standingsCaption(false),
  podAccent,
  besideName,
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
                <Hint label="How the ranking works" content={RANKING_HINT} className="hover:text-foreground">
                  Rank
                </Hint>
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
              const unseen = unseenPlayerIds.has(row.player.id);

              return (
                <tr
                  key={`${row.player.id}${flashPlayerId === row.player.id ? "-flash" : ""}`}
                  className={cn(
                    "border-b-2 border-border align-middle last:border-b-0",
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
                    <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
                      <PlayerFace
                        player={row.player}
                        accent={resolveAccent(row.player.accent, podAccent)}
                        className="mt-0.5"
                      />
                      {/* On a phone the commander's line drops under the portrait, where it has the whole cell's width. */}
                      <div className="contents md:flex md:min-w-0 md:flex-col">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                          <PlayerName
                            playerId={row.player.id}
                            face={false}
                            className="text-base font-bold uppercase tracking-wide"
                          />
                          <LevelTag progress={row.player.progress} />
                          {row.player.creator ? <NameTag>Creator</NameTag> : null}
                          {besideName ? besideName(row.player) : null}
                          {unseen && (
                            <>
                              <span aria-hidden="true" className="inline-block size-2 bg-amber" />
                              <span className="sr-only">Won a game you have not seen</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1.5 flex min-w-0 basis-full flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] text-ink-soft md:mt-0 md:basis-auto">
                          <CommanderLabel
                            card={row.player.commander}
                            showPips
                            className="min-w-0"
                            // On a phone the pips stand for the commander; its name is a word away, in the preview.
                            nameClassName="text-ink-soft max-md:sr-only"
                          />
                          <span className="text-ink-faint">
                            {row.games} {row.games === 1 ? "game" : "games"}
                          </span>
                        </div>
                      </div>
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
