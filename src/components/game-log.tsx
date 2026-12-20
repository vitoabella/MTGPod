import { useEffect, useMemo, useState } from "react";

import { EmptyPanel } from "@/components/empty-panel";
import { TrophyBadge } from "@/components/awards/trophy-badge";
import { CommanderLabel } from "@/components/commander-label";
import { CommanderName } from "@/components/commander-hover-card";
import { Glyph } from "@/components/pixel-glyph";
import { PlayerFace } from "@/components/player-face";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { PlayerName, usePodAccent } from "@/components/player-preview";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { gameAwardBadges, gameAwardsMoreLabel } from "@/lib/game-award-badges";
import {
  HISTORY_PAGE_SIZE,
  groupGamesByMonth,
  moreGamesLabel,
  pageGames,
  queryOpensDetail,
  usesMonthHeadings,
} from "@/lib/game-history-view";
import { BADGE_SIZE } from "@/lib/pixel/scale";
import { bracketPositionName } from "@/lib/brackets";
import { formatGameDate, oneSidednessLabel } from "@/lib/pod-view";
import { resolveAccent } from "@/lib/pod-skin";
import {
  awardBadgeLabel,
  awardBadgeParts,
  awardPoints,
  formatTrophyPoints,
  type GameAwardPlay,
} from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import { formatBracket } from "@shared/bracket";
import type { GameAward, GameRecord, PlayerSummary } from "@shared/api";
import type { GameSort } from "@shared/game-history";

type GameLogProps = {
  games: readonly GameRecord[];
  players: readonly PlayerSummary[];
  unseenGameIds: ReadonlySet<string>;
  onMarkAllSeen: () => void;
  seasonLabel: string;
  canViewGames: boolean;
  isPrivate: boolean;
  /** True for whoever may record, edit and delete games. */
  canRecord: boolean;
  /** The history's season has no games, but the pod has games in another season. */
  hasGamesElsewhere: boolean;
  /** The history is showing a filtered result rather than every game of its season. */
  isFiltered?: boolean;
  onClearFilters?: () => void;
  /** Search, season, filters and sort, drawn inside the game history. */
  controls?: React.ReactNode;
  sort: GameSort;
  /** The search text, so a row that matches only in its detail opens by itself. */
  searchQuery?: string;
  /** A game that was just saved opens by itself. */
  justSavedGameId?: string | null;
  historyStatus?: "loading" | "ready" | "error";
  historyError?: string | null;
  onRetryHistory?: () => void;
  onRecordGame?: () => void;
  onEditGame?: (game: GameRecord) => void;
  onDeleteGame?: (game: GameRecord) => void;
  /** Plays one trophy this game earned on the award screen. */
  onPlayAward?: GameAwardPlay;
  /** Exporting is a recorder's action, shown at the right of the heading. */
  exporting?: boolean;
  exportNotice?: string | null;
  exportError?: string | null;
  onExport?: () => void;
};

const SMALL_ACTION =
  "min-h-10 border-2 border-border px-2 text-[13px] font-bold uppercase tracking-[0.06em] text-ink-soft hover:border-foreground hover:text-foreground";

const FIGURE_LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

/** The arrow that opens a game: a stepped pixel chevron, pointing down when the row is open. */
function RowCaret({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex flex-col items-center gap-[2px] transition-transform", open ? "rotate-0" : "-rotate-90")}
    >
      <span className="h-[2px] w-[10px] bg-current" />
      <span className="h-[2px] w-[6px] bg-current" />
      <span className="h-[2px] w-[2px] bg-current" />
    </span>
  );
}

/**
 * The players other than the winner as their portraits, standing shoulder to
 * shoulder in their own column, each later one leaning over the one before it
 * with no frame of its own. This line names the rest for a screen reader.
 */
function OtherFaces({ game, players }: { game: GameRecord; players: readonly PlayerSummary[] }) {
  const podAccent = usePodAccent();
  const others = game.table.flatMap((seat) => {
    if (seat.playerId === game.winnerId) return [];
    const player = players.find((candidate) => candidate.id === seat.playerId);
    return player ? [player] : [];
  });
  if (others.length === 0) return null;
  return (
    <span className="flex min-w-0 items-center">
      <span className="flex items-center -space-x-3">
        {others.map((player) => (
          <PlayerFace key={player.id} player={player} accent={resolveAccent(player.accent, podAccent)} />
        ))}
      </span>
      <span className="sr-only">Also at the table: {others.map((player) => player.name).join(", ")}.</span>
    </span>
  );
}

/** The square card a badge opens: the trophy, its step and points, and what a press does. */
function AwardCard({ award }: { award: GameAward }) {
  const { name, tier } = awardBadgeParts(award);
  return (
    <>
      <span className="block font-bold uppercase">{name}</span>
      <span className="block">
        {tier ? `${tier} · ` : ""}
        {formatTrophyPoints(awardPoints(award))} points
      </span>
      <span className="mt-1 block text-ink-faint">Press to play the award</span>
    </>
  );
}

/** The square card the row's count opens: every trophy it stands for, by name and step. */
function MoreAwardsCard({ awards }: { awards: readonly GameAward[] }) {
  return (
    <>
      <span className="block font-bold uppercase">More trophies</span>
      <ul className="mt-1 space-y-0.5">
        {awards.map((award, index) => {
          const { name, tier } = awardBadgeParts(award);
          return (
            <li key={`${award.trophyId}-${award.playerId ?? "pod"}-${award.tier}-${index}`}>
              {tier ? `${name} · ${tier}` : name}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The ring that marks a player who had a Sol Ring on the first turn. Its card says so for anyone who does not know the mark. */
function SolRingMark({ name }: { name: string | null }) {
  return (
    <PixelTooltip label="Turn 1 Sol Ring" content={`${name ?? "This player"} had a Sol Ring on the first turn.`}>
      <button
        type="button"
        aria-label="Turn 1 Sol Ring"
        className="relative inline-flex before:absolute before:-inset-2.5 hover:outline hover:outline-2 hover:outline-offset-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        <Glyph name="turn-1-sol-ring" />
      </button>
    </PixelTooltip>
  );
}

/** A row of whole cells filled from the left, with one cell outlined where a figure sits between two of them. */
function Meter({ filled, of, outlined }: { filled: number; of: number; outlined?: number | null }) {
  return (
    <span aria-hidden="true" className="inline-flex items-end gap-1">
      {Array.from({ length: of }, (_, index) => {
        const cell = index + 1;
        return (
          <span
            key={cell}
            className={cn(
              "size-4 md:size-5",
              cell <= filled ? "bg-gold" : "bg-cell",
              outlined === cell && "outline-2 outline-offset-2 outline-gold",
            )}
          />
        );
      })}
    </span>
  );
}

/** One readout of the game's score card: a label with its glyph, and the figure under it. */
function Figure({ glyph, label, children }: { glyph?: string; label: string; children: React.ReactNode }) {
  return (
    <div className="bg-background px-3 py-2.5">
      <p className={cn(FIGURE_LABEL, "flex min-h-6 items-center gap-2")}>
        {glyph ? <Glyph name={glyph} /> : null}
        {label}
      </p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/**
 * The game's score card, beside the table: how it was won, how one-sided it
 * was and the bracket it was played at, each as a figure on the cabinet's
 * cells. A figure the recorder left out says so rather than showing nothing.
 */
function GameScoreCard({ game }: { game: GameRecord }) {
  const score = game.oneSidedness;
  const bracket = game.bracket;
  const whole = bracket !== null && Number.isInteger(bracket);

  return (
    <div
      aria-label="How the game went"
      className="grid divide-y-2 divide-border border-2 border-border bg-border md:grid-rows-3"
    >
      <Figure glyph="saga" label="How it was won">
        <p className={cn("break-words", !game.howWon && "text-ink-faint")}>{game.howWon ?? "Not recorded"}</p>
      </Figure>

      <Figure label="One-sidedness">
        <div className="flex items-end justify-between gap-3">
          <span className="font-display text-4xl leading-none md:text-5xl">{score ?? "—"}</span>
          <Meter filled={score ?? 0} of={5} />
        </div>
        <p className={cn("mt-1.5", !score && "text-ink-faint")}>{oneSidednessLabel(score) ?? "Not recorded"}</p>
      </Figure>

      <Figure glyph="bracket" label="Bracket">
        <div className="flex items-end justify-between gap-3">
          <span className="font-display text-4xl leading-none md:text-5xl">
            {bracket === null ? "—" : formatBracket(bracket)}
          </span>
          {bracket !== null ? (
            <Meter filled={whole ? bracket : Math.floor(bracket)} of={5} outlined={whole ? null : Math.ceil(bracket)} />
          ) : null}
        </div>
        <p className={cn("mt-1.5", bracket === null && "text-ink-faint")}>
          {bracket === null ? "Not recorded" : bracketPositionName(bracket)}
        </p>
      </Figure>
    </div>
  );
}

export function GameLog({
  games,
  players,
  unseenGameIds,
  onMarkAllSeen,
  seasonLabel,
  canViewGames,
  isPrivate,
  canRecord,
  hasGamesElsewhere,
  isFiltered = false,
  onClearFilters,
  controls,
  sort,
  searchQuery = "",
  justSavedGameId = null,
  historyStatus = "ready",
  historyError = null,
  onRetryHistory,
  onRecordGame,
  onEditGame,
  onDeleteGame,
  onPlayAward,
  exporting = false,
  exportNotice = null,
  exportError = null,
  onExport,
}: GameLogProps) {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  const [shown, setShown] = useState(HISTORY_PAGE_SIZE);
  // The winner's portrait wears the player's accent, or the pod's when they chose none.
  const podAccent = usePodAccent();

  // A fresh list starts paging from the top again.
  useEffect(() => {
    setShown(HISTORY_PAGE_SIZE);
  }, [games]);

  // A search that matches only the detail opens those rows, so nothing is hidden.
  useEffect(() => {
    if (!searchQuery.trim()) return;
    const ids = games
      .filter((game) => queryOpensDetail(game, players, searchQuery))
      .map((game) => game.id);
    if (ids.length === 0) return;
    setOpenIds((current) => new Set([...current, ...ids]));
  }, [searchQuery, games, players]);

  // The game that was just saved opens by itself.
  useEffect(() => {
    if (!justSavedGameId) return;
    setOpenIds((current) => new Set([...current, justSavedGameId]));
  }, [justSavedGameId]);

  const visible = useMemo(() => pageGames(games, shown), [games, shown]);
  const monthGroups = useMemo(
    () => (usesMonthHeadings(sort) ? groupGamesByMonth(visible) : null),
    [sort, visible],
  );

  function toggle(gameId: string) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  }

  function renderGame(game: GameRecord) {
    const winnerCommander = game.table.find((seat) => seat.playerId === game.winnerId)?.commander ?? null;
    const badges = gameAwardBadges(game.awards);
    const unseen = unseenGameIds.has(game.id);
    const open = openIds.has(game.id);
    const detailId = `game-detail-${game.id}`;
    const dateText = formatGameDate(game.playedOn);
    const winnerPlayer = players.find((player) => player.id === game.winnerId) ?? null;
    const winnerName = winnerPlayer?.name ?? "an unknown player";
    const turnText = game.turnCount === null ? "Turn not recorded" : `Turn ${game.turnCount}`;

    return (
      <li
        key={game.id}
        data-game-id={game.id}
        className="border-b-2 border-border"
      >
        <div className="flex items-start">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={open ? detailId : undefined}
            aria-label={`${open ? "Close" : "Open"} the game from ${dateText}, won by ${winnerName}`}
            onClick={() => toggle(game.id)}
            className="flex min-h-11 w-11 shrink-0 items-center justify-center border-r-2 border-transparent text-ink-soft hover:border-border hover:text-foreground md:min-h-10"
          >
            <RowCaret open={open} />
          </button>

          <div className="min-w-0 flex-1 py-2 pr-1">
            <div
              className="game-row cursor-pointer"
              onClick={(event) => {
                if (
                  (event.target as HTMLElement).closest(
                    "a,button,input,select,textarea,[role='button'],[role='dialog']",
                  )
                ) {
                  return;
                }
                toggle(game.id);
              }}
            >
              <time
                data-column="date"
                dateTime={game.playedOn}
                className="min-w-0 truncate font-display text-base text-ink-soft"
              >
                {dateText}
              </time>

              <span
                data-column="winner"
                className={cn(
                  "inline-flex shrink-0 justify-self-start overflow-hidden",
                  winnerPlayer && "outline-2 outline-gold",
                )}
              >
                {winnerPlayer ? (
                  <PlayerFace
                    player={winnerPlayer}
                    accent={resolveAccent(winnerPlayer.accent, podAccent)}
                  />
                ) : null}
              </span>

              <span data-column="name" className="flex min-w-0 items-center gap-2">
                <PlayerName
                  playerId={game.winnerId}
                  face={false}
                  className="min-w-0 flex-1 font-bold uppercase tracking-wide [&>span:last-child]:truncate"
                />
                {unseen ? (
                  <span className="shrink-0 bg-amber px-1.5 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-background motion-safe:animate-blink">
                    New
                  </span>
                ) : null}
              </span>

              <span data-column="commander" className="flex min-w-0 items-center gap-1.5">
                {winnerCommander ? (
                  <CommanderName
                    card={winnerCommander}
                    className="min-w-0"
                    nameClassName="min-w-0 truncate text-[15px] text-ink-soft"
                  />
                ) : (
                  <span className="min-w-0 truncate text-[15px] text-ink-soft">No commander</span>
                )}
              </span>

              <span data-column="others" className="flex min-w-0 items-center">
                <OtherFaces game={game} players={players} />
              </span>

              <span
                data-column="turn"
                className="flex w-20 min-w-0 items-center gap-1 text-[13px] text-ink-faint"
              >
                {game.turnCount === null ? (
                  <span className="min-w-0 truncate" title={turnText}>
                    {turnText}
                  </span>
                ) : (
                  <>
                    <Glyph name="down-to-the-wire" />
                    <span aria-label={turnText}>
                      <span aria-hidden="true">{game.turnCount}</span>
                    </span>
                  </>
                )}
              </span>

              {game.awards.length > 0 ? (
                <ul
                  data-column="awards"
                  aria-label="Trophies this game earned"
                  className="flex w-[8.375rem] shrink-0 items-center gap-0.5"
                >
                  {badges.shown.map((award, index) => {
                    const label = awardBadgeLabel(award);
                    return (
                      <li key={`${award.trophyId}-${award.playerId ?? "pod"}-${award.tier}-${index}`}>
                        <PixelTooltip
                          label={label}
                          content={<AwardCard award={award} />}
                          cardClassName="left-1/2 -translate-x-1/2"
                        >
                          <button
                            type="button"
                            aria-label={`${label}. Play the award.`}
                            onClick={() => onPlayAward?.(game, award, index)}
                            className="relative block size-8 before:absolute before:-inset-1 hover:outline hover:outline-2 hover:outline-offset-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                          >
                            <span aria-hidden="true">
                              <TrophyBadge trophyId={award.trophyId} tier={award.tier} size={BADGE_SIZE} />
                            </span>
                          </button>
                        </PixelTooltip>
                      </li>
                    );
                  })}
                  {badges.hidden.length > 0 ? (
                    <li>
                      <PixelTooltip
                        label={gameAwardsMoreLabel(badges.hidden.length)}
                        content={<MoreAwardsCard awards={badges.hidden} />}
                        cardClassName="left-auto right-0"
                      >
                        <button
                          type="button"
                          aria-label={gameAwardsMoreLabel(badges.hidden.length)}
                          className="flex size-8 items-center justify-center border-2 border-border bg-background text-[13px] font-bold tracking-[0.02em] text-ink-soft hover:border-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                        >
                          <span aria-hidden="true">+{badges.hidden.length}</span>
                        </button>
                      </PixelTooltip>
                    </li>
                  ) : null}
                </ul>
              ) : (
                <span data-column="awards" aria-hidden="true" className="block h-0 w-[8.375rem]" />
              )}
            </div>

            {open ? (
              <div id={detailId} className="mt-2 space-y-2 border-t-2 border-border pt-2 text-[15px] leading-snug">
                {/* The table and the story of the game stand at the left; its figures, as a score card, at the right. */}
                <div className="grid gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1fr)_15rem]">
                  <div className="min-w-0 space-y-2">
                    <ul aria-label="Everyone at the table" className="space-y-1">
                      {game.table.map((seat) => {
                        const player = players.find((candidate) => candidate.id === seat.playerId);
                        const won = seat.playerId === game.winnerId;
                        return (
                          <li key={seat.playerId} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            {player ? (
                              <PlayerName
                                playerId={player.id}
                                crowned={won}
                                className={cn("font-bold uppercase tracking-wide", won && "text-gold")}
                              />
                            ) : (
                              <span className={cn("font-bold uppercase tracking-wide", won && "text-gold")}>
                                Unknown player
                              </span>
                            )}
                            <CommanderLabel
                              card={seat.commander}
                              size={24}
                              showPips
                              emptyLabel="No commander recorded"
                              className="min-w-0"
                              nameClassName="text-[15px] text-ink-soft"
                            />
                            {seat.turnOneSolRing ? <SolRingMark name={player?.name ?? null} /> : null}
                          </li>
                        );
                      })}
                    </ul>

                    {game.flavor.length > 0 ? (
                      <p className="flex flex-wrap items-center gap-1.5">
                        <span className="text-ink-faint">Old tags: </span>
                        {game.flavor.map((tag) => (
                          <span
                            key={tag}
                            className="border border-ink-soft/70 px-1.5 py-0.5 text-[13px] uppercase tracking-[0.06em] text-ink-soft"
                          >
                            {tag}
                          </span>
                        ))}
                      </p>
                    ) : null}

                    {game.notes ? (
                      <p className="break-words text-ink-faint">
                        <span className="text-ink-soft">Notes: </span>
                        {game.notes}
                      </p>
                    ) : null}
                  </div>

                  <GameScoreCard game={game} />
                </div>

                {game.awards.length > 0 ? (
                  <div>
                    <p className="text-ink-faint">Trophies this game earned</p>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {game.awards.map((award, index) => {
                        const label = awardBadgeLabel(award);
                        const earner = award.playerId
                          ? players.find((player) => player.id === award.playerId)?.name
                          : null;
                        return (
                          <li key={`${award.trophyId}-${award.playerId ?? "pod"}-${award.tier}-${index}`}>
                            <button
                              type="button"
                              aria-label={`${earner ? `${earner}: ` : ""}${label}. Play the award.`}
                              onClick={() => onPlayAward?.(game, award, index)}
                              className="flex items-center gap-1.5 border border-ink-soft/70 px-1.5 py-1 text-[13px] leading-none text-ink-soft hover:border-foreground hover:text-foreground focus-visible:border-foreground"
                            >
                              <TrophyBadge trophyId={award.trophyId} tier={award.tier} size={BADGE_SIZE} />
                              <span>
                                {earner ? `${earner}: ` : ""}
                                {label}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}

                {canRecord && onEditGame && onDeleteGame ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" className={SMALL_ACTION} onClick={() => onEditGame(game)}>
                      Edit<span className="sr-only"> game from {dateText}</span>
                    </button>
                    <button type="button" className={SMALL_ACTION} onClick={() => onDeleteGame(game)}>
                      Delete<span className="sr-only"> game from {dateText}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </li>
    );
  }

  const remaining = games.length - visible.length;

  return (
    <section aria-labelledby="games-heading">
      <SectionHeading
        bar
        emblem="swords"
        id="games-heading"
        actions={
          canViewGames ? (
            <>
              {/* The status overlays the rule's end rather than taking room, so a list being read again moves neither the page nor its actions. */}
              <span role="status" className="relative hidden w-0 sm:block">
                <span
                  className={cn(
                    "absolute right-0 top-1/2 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap bg-(--pod-accent) pl-2 text-[13px] text-(--pod-accent-ink)",
                    historyStatus !== "loading" && "hidden",
                  )}
                >
                  <span aria-hidden="true" className="inline-block size-2 bg-current motion-safe:animate-blink" />
                  Reading the games…
                </span>
              </span>
              {unseenGameIds.size > 0 ? (
                <Button variant="pixel-outline" size="sm" className="min-h-11 px-2 text-[13px] md:min-h-9" onClick={onMarkAllSeen}>
                  Mark all seen
                </Button>
              ) : null}
              {canRecord && onExport ? (
                <Button
                  variant="pixel-outline"
                  size="sm"
                  className="min-h-11 px-2 text-[13px] md:min-h-9"
                  onClick={onExport}
                  disabled={exporting}
                  title="Every game in this pod, not only the ones shown"
                >
                  {exporting ? "Exporting…" : "Export CSV"}
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      >
        Game history
      </SectionHeading>

      {exportNotice ? (
        <p role="status" className="mt-1 text-[13px] text-ink-faint">
          {exportNotice}
        </p>
      ) : null}
      {exportError ? (
        <p role="alert" className="mt-1 border-2 border-destructive px-2 py-1.5 text-[13px] leading-snug text-destructive">
          {exportError}
        </p>
      ) : null}

      {canViewGames ? controls : null}

      {canViewGames && historyStatus === "error" && games.length > 0 ? (
        <div role="alert" className="mt-2 border-2 border-destructive/70 bg-background p-3">
          <p className="text-[15px] text-ink-soft">
            {historyError ?? "The games did not load."} The last figures stand below.
          </p>
          {onRetryHistory ? (
            <Button variant="pixel-outline" size="lg" className="mt-2 h-11 px-3 md:h-10" onClick={onRetryHistory}>
              Try again
            </Button>
          ) : null}
        </div>
      ) : null}

      {!canViewGames ? (
        <EmptyPanel title="The games are private" className="mt-4">
          <p>Only the pod&rsquo;s owner and members can see the game log.</p>
          {isPrivate ? null : <p>The owner can change this from their own browser.</p>}
        </EmptyPanel>
      ) : historyStatus === "loading" && games.length === 0 ? (
        <p className="mt-4 border-2 border-border bg-background p-4 text-[15px] text-ink-soft">Reading the games…</p>
      ) : historyStatus === "error" && games.length === 0 ? (
        <div role="alert" className="mt-4 border-2 border-destructive/70 bg-background p-4">
          <p className="text-[15px] text-ink-soft">{historyError ?? "The games did not load."}</p>
          {onRetryHistory ? (
            <Button variant="pixel-outline" size="lg" className="mt-3 h-11 px-3 md:h-10" onClick={onRetryHistory}>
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
            <p>Try another search or filter.</p>
          ) : hasGamesElsewhere ? (
            <p>Pick another season above, or record a game played in this one.</p>
          ) : canRecord ? (
            <p>The standings start keeping score with the first result.</p>
          ) : (
            <p>Games appear here after the next game night.</p>
          )}
        </EmptyPanel>
      ) : (
        <>
          {monthGroups ? (
            monthGroups.map((group) => (
              <section key={group.key} aria-label={group.label} className="mt-3">
                <h3 className="border-t-2 border-foreground py-1 text-[13px] font-bold uppercase tracking-[0.08em] text-ink-faint">
                  {group.label}
                </h3>
                <ol aria-label={`${group.label} games`} className="border-t-2 border-border">
                  {group.games.map(renderGame)}
                </ol>
              </section>
            ))
          ) : (
            <ol aria-label="Games" className="mt-3 border-t-2 border-foreground">
              {visible.map(renderGame)}
            </ol>
          )}

          {remaining > 0 ? (
            <div className="mt-4 flex justify-center">
              <Button
                variant="pixel-outline"
                size="lg"
                className="h-11 px-4 md:h-10"
                onClick={() => setShown((current) => current + HISTORY_PAGE_SIZE)}
              >
                {moreGamesLabel(remaining)}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
