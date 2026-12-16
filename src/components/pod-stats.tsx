import { CommanderLabel } from "@/components/commander-label";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { playerNames } from "@/lib/pod-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary } from "@shared/api";
import type { CommanderLeader, PairTally, TopPartner } from "@shared/stats";

type PodStatsProps = {
  leader: CommanderLeader | null;
  pair: PairTally | null;
  partners: readonly TopPartner[];
  players: readonly PlayerSummary[];
};

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

export function PodStats({ leader, pair, partners, players }: PodStatsProps) {
  const leaderPlayers = leader ? playerNames(players, leader.playerIds) : [];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <section className="border-2 border-foreground p-4">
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
          <p className="mt-3 text-[15px] text-ink-soft">No game has been won with a recorded commander this season.</p>
        )}
      </section>

      <section className="border-2 border-foreground p-4">
        <h2 className={cn(LABEL, ACCENT_TEXT)}>Most paired</h2>
        {pair ? (
          <>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-5xl leading-none">{pair.games}</span>
              <span className="text-[15px] text-ink-soft">games together</span>
            </p>
            <p className="mt-2 text-[15px]">
              <span className="font-bold uppercase">{pair.first.name}</span>
              <span className="text-ink-soft"> and </span>
              <span className="font-bold uppercase">{pair.second.name}</span>
            </p>
          </>
        ) : (
          <p className="mt-3 text-[15px] text-ink-soft">No shared games this season yet.</p>
        )}
      </section>

      <section className="border-2 border-border p-4 sm:col-span-2 lg:col-span-1">
        <h2 className={cn(LABEL, ACCENT_TEXT)}>Played most with</h2>
        {partners.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No shared games this season yet.</p>
        ) : (
          <ul className="mt-2">
            {partners.map((entry) => (
              <li
                key={entry.player.id}
                className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-border py-1.5 text-[15px] last:border-b-0"
              >
                <span>{entry.player.name}</span>
                <span className="text-ink-soft">
                  {entry.partner.name} · {entry.games} {entry.games === 1 ? "game" : "games"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
