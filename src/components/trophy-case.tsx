import { Link } from "react-router";

import { Glyph } from "@/components/pixel-glyph";
import { Hint } from "@/components/hint";
import { SectionHeading } from "@/components/section-heading";
import { StandingFigure } from "@/components/standing-figure";
import { TrophyBadgeButton } from "@/components/trophy-badge-button";
import { ACCENT_TEXT, resolveAccent } from "@/lib/pod-skin";
import { formatTrophyPoints, trophyShowcase, type TrophyShowcaseItem } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent, PodTrophiesResponse, TrophyState } from "@shared/api";

type ShelfProps = {
  items: readonly TrophyShowcaseItem[];
  rarity: PodTrophiesResponse["rarity"];
  label: string;
  onReplay: (state: TrophyState) => void;
  /** The player whose shelf this is: their character stands at the left end of it. */
  player?: PlayerSummary;
  /** The pod's accent, for a player who has chosen none of their own. */
  podAccent?: PodAccent;
  /** The badges' size: 32px on a player's shelf, 64px on the pod's own. */
  size?: 32 | 64;
};

/** Earned trophies standing on one flat pixel shelf, with the player's character at its left end. */
function Shelf({ items, rarity, label, onReplay, player, podAccent, size = 32 }: ShelfProps) {
  if (items.length === 0) return null;

  return (
    <div className="border-2 border-border bg-(--surface)">
      <ul aria-label={label} className="flex flex-wrap items-end gap-x-3 gap-y-3 px-3 pb-1 pt-3">
        {player && podAccent ? (
          <li className="flex list-none items-end">
            <StandingFigure player={player} accent={resolveAccent(player.accent, podAccent)} />
          </li>
        ) : null}
        {items.map((item) => (
          <li key={item.definition.id} className={size === 64 ? "w-16" : "w-10"}>
            <div className="flex justify-center">
              <TrophyBadgeButton item={item} rarity={rarity} size={size} onActivate={() => onReplay(item.state)} />
            </div>
          </li>
        ))}
      </ul>

      <div aria-hidden="true" className="relative h-1 bg-border">
        <span className="absolute -top-1 left-0 h-2 w-0.5 bg-border" />
        <span className="absolute -top-1 right-0 h-2 w-0.5 bg-border" />
      </div>
    </div>
  );
}

type TrophyCaseProps = {
  trophies: PodTrophiesResponse;
  players: readonly PlayerSummary[];
  playerHref: (playerId: string) => string;
  onReplay: (state: TrophyState) => void;
  /** The pod's accent, worn by a character of a player who has chosen none of their own. */
  podAccent?: PodAccent;
};

/** The pod's trophy room: points and the pod's own shelf on one row, then one shelf per player. */
export function TrophyCase({ trophies, players, playerHref, onReplay, podAccent }: TrophyCaseProps) {
  const podItems = trophyShowcase(trophies.awards, "pod");
  const playerItems = new Map(
    players.map((player) => [player.id, trophyShowcase(trophies.awards, "player", player.id)]),
  );

  return (
    <section
      id="trophy-room"
      aria-labelledby="trophies-heading"
      tabIndex={-1}
      className="scroll-mt-4 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
    >
      <SectionHeading bar emblem="cup" id="trophies-heading">
        Trophy room
      </SectionHeading>

      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center md:gap-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-y-2 border-foreground py-3 md:border-y-0 md:border-r-2 md:border-border md:py-0 md:pr-6">
          <span className="flex items-center gap-2">
            <Glyph name="rule-0" />
            <span className={cn("font-display text-4xl leading-none", ACCENT_TEXT)}>
              {formatTrophyPoints(trophies.points.pod)}
            </span>
            <Hint
              label="How the pod's points are counted"
              content={
                <>
                  The pod&rsquo;s points come from its own trophies and from the trophies its players earned in this
                  pod. A player&rsquo;s trophies from their other pods never count here.
                </>
              }
              className="text-[13px] uppercase tracking-[0.08em] text-ink-soft hover:text-foreground"
            >
              pod points
            </Hint>
          </span>
        </div>

        <div className="min-w-0">
          {podItems.length > 0 ? (
            <Shelf
              items={podItems}
              rarity={trophies.rarity}
              label="Pod trophies on the shelf"
              onReplay={onReplay}
              size={64}
            />
          ) : (
            <p className="border-2 border-border bg-background p-3 text-[15px] text-ink-soft">
              No pod trophies are awarded yet.
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="player-trophies-heading" className="mt-8">
        <SectionHeading
          as="h3"
          id="player-trophies-heading"
          className="border-t-2 border-border pt-5"
        >
          Players
        </SectionHeading>

        {players.length === 0 ? (
          <p className="mt-3 text-[15px] text-ink-soft">No players on the roster yet.</p>
        ) : (
          <ul aria-label="Trophies by player" className="mt-3">
            {players.map((player) => {
              const items = playerItems.get(player.id) ?? [];
              const points = trophies.points.players[player.id] ?? 0;
              return (
                <li key={player.id} className="border-b-2 border-border py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <Link
                      to={playerHref(player.id)}
                      className="text-base font-bold uppercase tracking-wide hover:underline hover:underline-offset-4"
                    >
                      {player.name}
                    </Link>
                    <span className="text-[15px] text-ink-soft">{formatTrophyPoints(points)} points</span>
                  </div>

                  {items.length === 0 ? (
                    <p className="mt-1.5 text-[13px] text-ink-faint">No player trophies yet.</p>
                  ) : (
                    <div className="mt-2">
                      <Shelf
                        items={items}
                        rarity={trophies.rarity}
                        label={`${player.name}'s trophies on the shelf`}
                        onReplay={onReplay}
                        player={player}
                        podAccent={podAccent}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}

type PlayerTrophyShelfProps = {
  trophies: PodTrophiesResponse;
  playerId: string;
  onReplay: (state: TrophyState) => void;
};

/** One player's page: the same shelves, limited to that player's trophies. */
export function PlayerTrophyShelf({ trophies, playerId, onReplay }: PlayerTrophyShelfProps) {
  const items = trophyShowcase(trophies.awards, "player", playerId);
  const points = trophies.points.players[playerId] ?? 0;

  return (
    <section aria-labelledby="player-trophies-heading" className="mt-9 min-w-0 border-t-2 border-border pt-7">
      <SectionHeading id="player-trophies-heading">Trophy case</SectionHeading>
      <p className="mt-2 text-[15px] text-ink-soft">
        {formatTrophyPoints(points)} points. Every trophy earned here stands on the shelf.
      </p>

      {items.length > 0 ? (
        <div className="mt-4">
          <Shelf
            items={items}
            rarity={trophies.rarity}
            label="This player's trophies on the shelf"
            onReplay={onReplay}
          />
        </div>
      ) : (
        <p className="mt-3 border-2 border-border p-4 text-[15px] text-ink-soft">No player trophies are awarded yet.</p>
      )}
    </section>
  );
}
