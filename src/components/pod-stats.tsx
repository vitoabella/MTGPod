import { CommanderLabel } from "@/components/commander-label";
import { mostPairedEmpty, pairFigure, topCommanderEmpty } from "@/lib/pod-stats-view";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { playerNames } from "@/lib/pod-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary } from "@shared/api";
import type { CommanderLeader, PairTally } from "@shared/stats";

type PodStatsProps = {
  leader: CommanderLeader | null;
  pair: PairTally | null;
  players: readonly PlayerSummary[];
  /** How many games were played in the period the pair is counted over: one season, or every season for All time. */
  totalGames: number;
  /** True when the figures cover every season together, rather than the season on show. */
  allTime?: boolean;
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

/**
 * The period's two side figures, top commander and most paired, as two cells
 * on a 2px rule beside the standings. Each cell is a window on the cabinet
 * black, one step below the board it sits in.
 */
export function PodStats({ leader, pair, players, totalGames, allTime = false }: PodStatsProps) {
  const leaderPlayers = leader ? playerNames(players, leader.playerIds) : [];
  const figure = pair ? pairFigure(pair.games, totalGames) : null;

  return (
    <div className="grid gap-0.5 bg-border sm:grid-cols-2 lg:grid-cols-1">
      <section className="bg-background p-4">
        <h2 className={cn(LABEL, ACCENT_TEXT)}>Top commander</h2>
        {leader ? (
          <>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-5xl leading-none">{leader.wins}</span>
              <span className="text-[15px] text-ink-soft">{leader.wins === 1 ? "win" : "wins"}</span>
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-[15px]">
              <CommanderLabel
                card={leader.commander}
                size={28}
                showPips
                className="min-w-0"
                nameClassName="text-ink-soft"
              />
            </p>
            {leaderPlayers.length > 0 ? (
              <p className="mt-1 text-[15px] text-ink-faint">Won by {leaderPlayers.join(", ")}</p>
            ) : null}
          </>
        ) : (
          <p className="mt-3 text-[15px] text-ink-soft">{topCommanderEmpty(allTime)}</p>
        )}
      </section>

      <section className="bg-background p-4">
        <h2 className={cn(LABEL, ACCENT_TEXT)}>Most paired</h2>
        {pair && figure ? (
          <>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-display text-5xl leading-none">
                <span aria-hidden="true">{figure.figure}</span>
                <span className="sr-only">{figure.spoken}</span>
              </span>
              <span className="text-[15px] text-ink-soft">{figure.unit}</span>
            </p>
            <p className="mt-2 text-[15px]">
              <span className="font-bold uppercase">{pair.first.name}</span>
              <span className="text-ink-soft"> and </span>
              <span className="font-bold uppercase">{pair.second.name}</span>
            </p>
          </>
        ) : (
          <p className="mt-3 text-[15px] text-ink-soft">{mostPairedEmpty(allTime)}</p>
        )}
      </section>
    </div>
  );
}
