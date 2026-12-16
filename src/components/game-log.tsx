import { Fragment, type ReactNode } from "react";

import { EmptyPanel } from "@/components/empty-panel";
import { TrophyBadge } from "@/components/awards/trophy-badge";
import { CommanderLabel } from "@/components/commander-label";
import { PlayerName } from "@/components/player-preview";
import { Button } from "@/components/ui/button";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { formatGameDate, oneSidednessLabel } from "@/lib/pod-view";
import { awardBadgeLabel } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { GameRecord, PlayerSummary } from "@shared/api";

type GameLogProps = {
  games: readonly GameRecord[];
  players: readonly PlayerSummary[];
  selectedPlayerId: string | null;
  unseenGameIds: ReadonlySet<string>;
  onMarkAllSeen: () => void;
  onClearSelection: () => void;
  seasonLabel: string;
  canViewGames: boolean;
  isPrivate: boolean;
  /** True for whoever may record, edit and delete games. */
  canRecord: boolean;
  /** The pod has games in another season, so this season's emptiness is not the pod's first game. */
  hasGamesElsewhere: boolean;
  /** The history is showing a filtered result rather than every game. */
  isFiltered?: boolean;
  onClearFilters?: () => void;
  /** Search, filters and sort, drawn inside the game history. */
  controls?: ReactNode;
  sortLabel?: string;
  historyStatus?: "loading" | "ready" | "error";
  historyError?: string | null;
  onRetryHistory?: () => void;
  onRecordGame?: () => void;
  onEditGame?: (game: GameRecord) => void;
  onDeleteGame?: (game: GameRecord) => void;
};

const SMALL_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground";

export function GameLog({
  games,
  players,
  selectedPlayerId,
  unseenGameIds,
  onMarkAllSeen,
  onClearSelection,
  seasonLabel,
  canViewGames,
  isPrivate,
  canRecord,
  hasGamesElsewhere,
  isFiltered = false,
  onClearFilters,
  controls,
  sortLabel = "Newest first",
  historyStatus = "ready",
  historyError = null,
  onRetryHistory,
  onRecordGame,
  onEditGame,
  onDeleteGame,
}: GameLogProps) {
  const selectedPlayer = selectedPlayerId ? players.find((player) => player.id === selectedPlayerId) : undefined;

  return (
    <section aria-labelledby="games-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="games-heading" className={cn("font-display text-3xl leading-none md:text-4xl", ACCENT_TEXT)}>
          Game history
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          {selectedPlayer && canViewGames && (
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft underline underline-offset-4 hover:text-foreground"
            >
              Clear highlight
            </button>
          )}
          {canViewGames && unseenGameIds.size > 0 && (
            <Button variant="pixel-outline" size="sm" className="min-h-11 px-2 md:min-h-9" onClick={onMarkAllSeen}>
              Mark all seen
            </Button>
          )}
        </div>
      </div>

      {selectedPlayer && canViewGames && (
        <p className="mt-1.5 text-[15px] text-ink-soft">
          Highlighting {selectedPlayer.name}&rsquo;s games. The rest stay in place, dimmed.
        </p>
      )}

      {canViewGames ? controls : null}

      {!canViewGames ? (
        <EmptyPanel title="The games are private" className="mt-4">
          <p>
            This pod is private. Its standings, top commanders and pairings stay public, but only the pod&rsquo;s owner
            and members can see the game log.
          </p>
          {isPrivate ? null : <p>The owner can change its games, and its privacy, from their own browser.</p>}
        </EmptyPanel>
      ) : historyStatus === "loading" ? (
        <p className="mt-4 border-2 border-border p-4 text-[15px] text-ink-soft">Reading the games…</p>
      ) : historyStatus === "error" ? (
        <div role="alert" className="mt-4 border-2 border-destructive/70 p-4">
          <p className="text-[15px] text-ink-soft">{historyError ?? "The games did not load."}</p>
          {onRetryHistory ? (
            <Button
              variant="pixel-outline"
              size="lg"
              className="mt-3 h-11 px-3 md:h-10"
              onClick={onRetryHistory}
            >
              Try again
            </Button>
          ) : null}
        </div>
      ) : games.length === 0 ? (
        <EmptyPanel
          className="mt-4"
          title={
            isFiltered
              ? "No games match these choices"
              : hasGamesElsewhere
                ? `No games in ${seasonLabel}`
                : canRecord
                  ? "Record your first game"
                  : "No games recorded yet"
          }
          action={
            isFiltered && onClearFilters ? (
              <Button variant="pixel-outline" size="lg" className="h-11 px-4 md:h-10" onClick={onClearFilters}>
                Clear everything
              </Button>
            ) : canRecord && onRecordGame ? (
              <Button variant="pixel-accent" size="lg" className="h-11 px-4 md:h-10" onClick={onRecordGame}>
                Record a game
              </Button>
            ) : undefined
          }
        >
          {isFiltered ? (
            <p>
              Try a different search, player, flavor, turn range or season. Clear everything brings the full history
              back.
            </p>
          ) : hasGamesElsewhere ? (
            <p>
              Nothing was played in {seasonLabel}. Pick another season above to look at its games, or record a game
              played in this one.
            </p>
          ) : canRecord ? (
            <p>
              The table is set. Add the first result of the season and the standings start keeping score. Everyone at
              the table counts, and the winner&rsquo;s commander is kept with the game.
            </p>
          ) : (
            <p>
              This pod has not recorded a game yet. Standings, commanders and pairings appear here after the next game
              night.
            </p>
          )}
        </EmptyPanel>
      ) : (
        <ol aria-label={`${seasonLabel} games, ${sortLabel}`} className="mt-3 border-t-2 border-foreground">
          {games.map((game) => {
            const winnerCommander = game.table.find((seat) => seat.playerId === game.winnerId)?.commander ?? null;
            const opponentIds = game.table
              .filter((seat) => seat.playerId !== game.winnerId)
              .map((seat) => seat.playerId);
            const dimmed = selectedPlayerId !== null && !game.table.some((seat) => seat.playerId === selectedPlayerId);
            const unseen = unseenGameIds.has(game.id);
            const oneSidedness = oneSidednessLabel(game.oneSidedness);

            return (
              <li key={game.id} className={cn("border-b-2 border-border py-3.5", dimmed && "opacity-40")}>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <time dateTime={game.playedOn} className="w-14 shrink-0 font-display text-base text-ink-soft md:w-16">
                    {formatGameDate(game.playedOn)}
                  </time>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <PlayerName
                        playerId={game.winnerId}
                        className="font-bold uppercase tracking-wide"
                      />
                      <span className="flex min-w-0 items-center gap-2 text-[15px]">
                        <CommanderLabel
                          card={winnerCommander}
                          size={26}
                          showPips
                          emptyLabel="No commander recorded"
                          className="min-w-0"
                          nameClassName="text-ink-soft"
                        />
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        {game.flavor.map((tag) => (
                          <span
                            key={tag}
                            className="border border-ink-soft/70 px-1.5 py-0.5 text-[13px] uppercase tracking-[0.06em] text-ink-soft"
                          >
                            {tag}
                          </span>
                        ))}
                        {unseen && (
                          <span className="bg-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-background motion-safe:animate-blink">
                            New
                          </span>
                        )}
                      </span>
                    </div>

                    <p className="mt-1 text-[15px] text-ink-soft">
                      vs{" "}
                      {opponentIds.map((playerId, index) => (
                        <Fragment key={playerId}>
                          {index > 0 ? ", " : null}
                          <PlayerName playerId={playerId} />
                        </Fragment>
                      ))}
                    </p>

                    <p className="mt-1 text-[13px] text-ink-faint">
                      {game.turnCount === null ? "Turn not recorded" : `Ended on turn ${game.turnCount}`}
                    </p>

                    {game.awards.length > 0 ? (
                      <ul aria-label="Trophies this game earned" className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {game.awards.map((award, index) => {
                          const label = awardBadgeLabel(award);
                          return (
                            <li key={`${award.trophyId}-${award.playerId ?? "pod"}-${award.tier}-${index}`}>
                              <span
                                title={label}
                                aria-label={label}
                                tabIndex={0}
                                className="group relative inline-flex border-2 border-border p-0.5 focus-visible:border-foreground"
                              >
                                <TrophyBadge trophyId={award.trophyId} tier={award.tier} size={20} />
                                <span
                                  aria-hidden="true"
                                  className="pointer-events-none absolute bottom-full left-0 z-10 mb-1 hidden whitespace-nowrap border-2 border-foreground bg-background px-1.5 py-1 text-[13px] text-foreground group-hover:block group-focus-within:block"
                                >
                                  {label}
                                </span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}

                    {game.howWon || oneSidedness || game.notes ? (
                      <div className="mt-1 space-y-0.5 text-[15px] leading-snug text-ink-soft">
                        {game.howWon ? (
                          <p>
                            <span className="text-ink-faint">How it was won: </span>
                            {game.howWon}
                            {oneSidedness ? <span className="text-ink-faint"> · {oneSidedness}</span> : null}
                          </p>
                        ) : oneSidedness ? (
                          <p className="text-ink-faint">{oneSidedness}</p>
                        ) : null}
                        {game.notes ? <p className="text-ink-faint break-words">{game.notes}</p> : null}
                      </div>
                    ) : null}
                  </div>

                  {canRecord && onEditGame && onDeleteGame ? (
                    <div className="flex w-full shrink-0 gap-2 sm:w-auto">
                      <button type="button" className={SMALL_ACTION} onClick={() => onEditGame(game)}>
                        Edit<span className="sr-only"> game from {formatGameDate(game.playedOn)}</span>
                      </button>
                      <button type="button" className={SMALL_ACTION} onClick={() => onDeleteGame(game)}>
                        Delete<span className="sr-only"> game from {formatGameDate(game.playedOn)}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
