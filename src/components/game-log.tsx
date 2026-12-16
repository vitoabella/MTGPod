import { ManaPips } from "@/components/mana-pips";
import { Button } from "@/components/ui/button";
import { formatGameDate, playerById, type Game, type Player } from "@/lib/pod";
import { cn } from "@/lib/utils";

type GameLogProps = {
  games: Game[];
  players: readonly Player[];
  selectedPlayerId: string | null;
  unseenCount: number;
  onMarkAllSeen: () => void;
  onClearSelection: () => void;
};

export function GameLog({
  games,
  players,
  selectedPlayerId,
  unseenCount,
  onMarkAllSeen,
  onClearSelection,
}: GameLogProps) {
  const selectedPlayer = selectedPlayerId ? playerById(players, selectedPlayerId) : undefined;

  return (
    <section aria-labelledby="games-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="games-heading" className="font-display text-3xl leading-none md:text-4xl">
          Latest games
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {selectedPlayer && (
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline underline-offset-4 hover:text-foreground"
            >
              Clear highlight
            </button>
          )}
          {unseenCount > 0 && (
            <Button variant="pixel-outline" size="sm" className="h-9 px-2" onClick={onMarkAllSeen}>
              Mark all seen
            </Button>
          )}
        </div>
      </div>

      {selectedPlayer && (
        <p className="mt-1.5 text-[15px] text-ink-soft">
          Highlighting {selectedPlayer.name}&rsquo;s games. The rest stay in place, dimmed.
        </p>
      )}

      {games.length === 0 ? (
        <p className="mt-4 border-t-2 border-foreground pt-4 text-[15px] text-ink-soft">
          No games recorded in this season yet.
        </p>
      ) : (
        <ol className="mt-3 border-t-2 border-foreground">
          {games.map((game) => {
            const winner = playerById(players, game.winnerId);
            if (!winner) return null;

            const opponents = game.tableIds
              .filter((playerId) => playerId !== game.winnerId)
              .flatMap((playerId) => {
                const player = playerById(players, playerId);
                return player ? [player.name] : [];
              });
            const dimmed = selectedPlayerId !== null && !game.tableIds.includes(selectedPlayerId);

            return (
              <li key={game.id} className={cn("border-b-2 border-border py-3.5", dimmed && "opacity-40")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <time dateTime={game.date} className="w-14 shrink-0 font-display text-base text-ink-soft md:w-16">
                    {formatGameDate(game.date)}
                  </time>
                  <span className="font-bold uppercase tracking-wide">{winner.name}</span>
                  <span className="flex min-w-0 items-center gap-2 text-[15px]">
                    <ManaPips colors={winner.colors} />
                    <span className="text-ink-soft">{winner.commander}</span>
                  </span>
                  <span className="ml-auto flex flex-wrap items-center gap-2">
                    {game.flavor.map((tag) => (
                      <span
                        key={tag}
                        className="border border-ink-soft/70 px-1.5 py-0.5 text-[13px] uppercase tracking-[0.06em] text-ink-soft"
                      >
                        {tag}
                      </span>
                    ))}
                    {!game.seen && (
                      <span className="bg-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-background motion-safe:animate-blink">
                        New
                      </span>
                    )}
                  </span>
                </div>
                <p className="mt-1 text-[15px] text-ink-soft md:pl-[4.75rem]">vs {opponents.join(", ")}</p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
