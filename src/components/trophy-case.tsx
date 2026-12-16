import { Link } from "react-router";
import { useState } from "react";

import { TrophyBadge } from "@/components/awards/trophy-badge";
import { PixelTooltip } from "@/components/pixel-tooltip";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { rarityText } from "@/lib/pod-record-view";
import { ACCENT_TEXT } from "@/lib/pod-skin";
import { playTap } from "@/lib/sound";
import {
  densitySwitchLabel,
  earnedCount,
  otherDensity,
  readDensityPreference,
  resolveDensity,
  writeDensityPreference,
  type TrophyDensity,
} from "@/lib/trophy-room";
import { formatTrophyPoints, trophyShowcase, type TrophyShowcaseItem } from "@/lib/trophy-view";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodTrophiesResponse, TrophyRarity, TrophyState } from "@shared/api";

const LABEL = "text-[13px] font-bold uppercase tracking-[0.08em] text-ink-soft";

function storageOrNull(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The shelf density in use, and the switch that overrides the rule and is remembered. */
function useShelfDensity(count: number): { density: TrophyDensity; toggle: () => void; chosen: boolean } {
  const [preference, setPreference] = useState<TrophyDensity | null>(() => readDensityPreference(storageOrNull()));
  const density = resolveDensity(count, preference);

  function toggle() {
    const next = otherDensity(density);
    setPreference(next);
    writeDensityPreference(storageOrNull(), next);
    playTap();
  }

  return { density, toggle, chosen: preference !== null };
}

/** The named description of one earned trophy: name, step, points and rarity. */
function trophyWords(item: TrophyShowcaseItem, rarity: TrophyRarity): string {
  const parts = [item.definition.name];
  if (item.tierLabel) parts.push(item.tierLabel);
  parts.push(`${formatTrophyPoints(item.points)} points`);
  if (item.disabled) parts.push("switched off");
  const held = rarityText(rarity.podsByTrophy[item.definition.id] ?? null, rarity.rankedPods);
  if (held) parts.push(held);
  return parts.join(" · ");
}

function TrophyCard({ item, rarity }: { item: TrophyShowcaseItem; rarity: TrophyRarity }) {
  const held = rarityText(rarity.podsByTrophy[item.definition.id] ?? null, rarity.rankedPods);
  return (
    <span className="block">
      <span className="block break-words text-[13px] font-bold uppercase tracking-[0.06em] text-foreground">
        {item.definition.name}
      </span>
      <span className="mt-0.5 block text-ink-soft">
        {item.tierLabel ? `${item.tierLabel} · ` : ""}
        {formatTrophyPoints(item.points)} points
        {item.disabled ? " · switched off" : ""}
      </span>
      {held ? <span className="mt-0.5 block text-ink-faint">{held}</span> : null}
    </span>
  );
}

type ShelfProps = {
  items: readonly TrophyShowcaseItem[];
  density: TrophyDensity;
  rarity: TrophyRarity;
  label: string;
  onReplay: (state: TrophyState) => void;
};

/** Earned trophies standing on one flat pixel shelf. */
function Shelf({ items, density, rarity, label, onReplay }: ShelfProps) {
  const earned = items.filter((item) => item.earned && item.state);
  if (earned.length === 0) return null;

  return (
    <div className="border-2 border-border bg-card">
      <ul aria-label={label} className="flex flex-wrap items-end gap-x-3 gap-y-3 px-3 pb-1 pt-3">
        {earned.map((item) => {
          const state = item.state as TrophyState;
          const words = trophyWords(item, rarity);
          const badge = <TrophyBadge trophyId={item.definition.id} tier={state.tier} size={density === "details" ? 64 : 32} />;
          const button = (
            <button
              type="button"
              onClick={() => onReplay(state)}
              aria-label={`${words}. Play the award again.`}
              className="block p-0.5 hover:outline hover:outline-2 hover:outline-offset-2 hover:outline-[var(--pod-accent)] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span aria-hidden="true">{badge}</span>
            </button>
          );

          return (
            <li key={`${item.definition.id}-${state.tier}`} className={density === "details" ? "w-28" : "w-10"}>
              <div className="flex justify-center">
                {density === "icons" ? (
                  <PixelTooltip label={words} content={<TrophyCard item={item} rarity={rarity} />}>
                    {button}
                  </PixelTooltip>
                ) : (
                  button
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div aria-hidden="true" className="relative h-1 bg-border">
        <span className="absolute -top-1 left-0 h-2 w-0.5 bg-border" />
        <span className="absolute -top-1 right-0 h-2 w-0.5 bg-border" />
      </div>

      {density === "details" ? (
        <ul aria-hidden="true" className="flex flex-wrap gap-x-3 gap-y-2 px-3 pb-3 pt-2">
          {earned.map((item) => (
            <li key={`${item.definition.id}-${item.state?.tier ?? 0}-plaque`} className="w-28 text-center">
              <span className="block break-words text-[13px] font-bold uppercase leading-snug tracking-[0.04em]">
                {item.definition.name}
              </span>
              <span className="block text-[13px] leading-snug text-ink-soft">
                {item.tierLabel ?? "Earned"}
              </span>
              <span className="block text-[13px] leading-snug text-ink-faint">
                {item.disabled ? "switched off" : `${formatTrophyPoints(item.points)} points`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The one quiet row for the trophies that are still locked. */
function LockedRow({ items }: { items: readonly TrophyShowcaseItem[] }) {
  const locked = items.filter((item) => item.locked);
  if (locked.length === 0) return null;

  return (
    <div className="mt-3">
      <p className={LABEL}>Still to earn</p>
      <ul aria-label="Trophies still to earn" className="mt-1.5 flex flex-wrap gap-1.5">
        {locked.map((item) => (
          <li
            key={item.definition.id}
            className="flex items-center gap-1.5 border border-border px-1.5 py-1 text-ink-faint"
          >
            <span aria-hidden="true">
              <TrophyBadge trophyId={item.definition.id} tier={0} size={16} locked />
            </span>
            {item.secretLocked ? (
              <span className="sr-only">Locked secret trophy</span>
            ) : (
              <span className="text-[13px] leading-none">{item.definition.name}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

type TrophyCaseProps = {
  trophies: PodTrophiesResponse;
  players: readonly PlayerSummary[];
  playerHref: (playerId: string) => string;
  /** Owner only: where the trophy switches live. */
  settingsHref?: string | null;
  onReplay: (state: TrophyState) => void;
};

/** The pod's trophy room: one shelf of pod trophies, then one shelf per player. */
export function TrophyCase({ trophies, players, playerHref, settingsHref, onReplay }: TrophyCaseProps) {
  const podItems = trophyShowcase(trophies.trophies, trophies.awards, trophies.disabled, "pod");
  const playerItems = new Map(
    players.map((player) => [
      player.id,
      trophyShowcase(trophies.trophies, trophies.awards, trophies.disabled, "player", player.id),
    ]),
  );
  const totalEarned = podItems.reduce((sum, item) => sum + (item.earned ? 1 : 0), 0) +
    [...playerItems.values()].reduce((sum, items) => sum + earnedCount(items), 0);
  const { density, toggle } = useShelfDensity(totalEarned);
  const playerPoints = Object.values(trophies.points.players).reduce((sum, points) => sum + points, 0);
  const anyEarned = totalEarned > 0;

  const switchButton = anyEarned ? (
    <Button variant="pixel-outline" size="sm" className="min-h-11 px-2 text-[13px] md:min-h-9" onClick={toggle}>
      {densitySwitchLabel(density)}
    </Button>
  ) : null;

  return (
    <section aria-labelledby="trophies-heading">
      <SectionHeading
        id="trophies-heading"
        actions={
          <>
            {switchButton}
            {settingsHref ? (
              <Button variant="pixel-outline" size="sm" className="min-h-11 px-2 text-[13px] md:min-h-9" asChild>
                <Link to={settingsHref}>Trophy switches</Link>
              </Button>
            ) : null}
          </>
        }
      >
        Trophy room
      </SectionHeading>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-y-2 border-foreground py-3">
        <p className="flex items-baseline gap-2">
          <span className={cn("font-display text-4xl leading-none", ACCENT_TEXT)}>
            {formatTrophyPoints(trophies.points.pod)}
          </span>
          <span className="text-[13px] uppercase tracking-[0.08em] text-ink-soft">pod points</span>
        </p>
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-soft">
          Counted from the pod&rsquo;s own trophies. Its players hold {formatTrophyPoints(playerPoints)} points of
          their own, never added to the pod&rsquo;s figure.
        </p>
      </div>

      <div className="mt-5">
        <h3 className={LABEL}>Pod trophies</h3>
        {podItems.some((item) => item.earned) ? (
          <div className="mt-2">
            <Shelf
              items={podItems}
              density={density}
              rarity={trophies.rarity}
              label="Pod trophies on the shelf"
              onReplay={onReplay}
            />
          </div>
        ) : (
          <p className="mt-2 border-2 border-border p-3 text-[15px] text-ink-soft">No pod trophies are awarded yet.</p>
        )}
        <LockedRow items={podItems} />
      </div>

      <section aria-labelledby="player-trophies-heading" className="mt-8">
        <SectionHeading
          as="h3"
          id="player-trophies-heading"
          className="border-t-2 border-border pt-5"
          actions={<p className="text-[15px] text-ink-soft">One shelf for each name on the roster.</p>}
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
              const earned = items.filter((item) => item.earned);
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

                  {earned.length === 0 ? (
                    <p className="mt-1.5 text-[13px] text-ink-faint">No player trophies yet.</p>
                  ) : (
                    <div className="mt-2">
                      <Shelf
                        items={items}
                        density={density}
                        rarity={trophies.rarity}
                        label={`${player.name}'s trophies on the shelf`}
                        onReplay={onReplay}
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
  const items = trophyShowcase(trophies.trophies, trophies.awards, trophies.disabled, "player", playerId);
  const points = trophies.points.players[playerId] ?? 0;
  const { density, toggle } = useShelfDensity(earnedCount(items));
  const earned = items.some((item) => item.earned);

  return (
    <section aria-labelledby="player-trophies-heading" className="mt-9 min-w-0 border-t-2 border-border pt-7">
      <SectionHeading
        id="player-trophies-heading"
        actions={
          earned ? (
            <Button variant="pixel-outline" size="sm" className="min-h-11 px-2 text-[13px] md:min-h-9" onClick={toggle}>
              {densitySwitchLabel(density)}
            </Button>
          ) : undefined
        }
      >
        Trophy case
      </SectionHeading>
      <p className="mt-2 text-[15px] text-ink-soft">
        {formatTrophyPoints(points)} points. Earned trophies stand on the shelf; the rest stay locked until a game earns
        them.
      </p>

      {earned ? (
        <div className="mt-4">
          <Shelf
            items={items}
            density={density}
            rarity={trophies.rarity}
            label="This player's trophies on the shelf"
            onReplay={onReplay}
          />
        </div>
      ) : (
        <p className="mt-3 border-2 border-border p-4 text-[15px] text-ink-soft">No player trophies are awarded yet.</p>
      )}
      <LockedRow items={items} />
    </section>
  );
}
