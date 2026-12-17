/**
 * Pod tiers. A pod's points buy its tier the way a player's experience buys
 * their level, but the ladder widens as it climbs: the first two tiers span
 * 100 points each, and every tier after them is twice as wide as the one
 * before, so pods that score in the thousands still share a tier. The last
 * tier is open, and holds every score above it.
 *
 * This file is shared by the API and the web app, so both agree on which
 * points belong to which tier and what each tier is called.
 */

/** One rung of the ladder: the first tier's number and the title it wears. */
export type PodTierRung = {
  /** The fewest points that reach this tier. */
  from: number;
  title: string;
};

/**
 * The ladder, lowest tier first. A new title is a new row, and its `from`
 * is where the tier begins. The first two tiers are 100 points wide; from
 * the third on, each tier is twice as wide as the one before it.
 */
export const POD_TIER_LADDER: readonly PodTierRung[] = [
  { from: 0, title: "Kitchen Table" },
  { from: 100, title: "Pizza Night" },
  { from: 200, title: "The Regulars" },
  { from: 400, title: "LGS Night" },
  { from: 800, title: "Value Town" },
  { from: 1600, title: "Deck Techs" },
  { from: 3200, title: "cEDH Curious" },
  { from: 6400, title: "Extra Turns Club" },
  { from: 12800, title: "Fast Mana" },
  { from: 25600, title: "Living the Dream" },
  { from: 51200, title: "Hall of Fame" },
];

/** How many cells a tier's progress bar has. Each cell is a tenth of the tier. */
export const TIER_PROGRESS_CELLS = 10;

/** A tier as the board shows it: its number, its title and the points it holds. */
export type PodTier = {
  /** The tier's number, counting from 1. */
  tier: number;
  title: string;
  /** The fewest points in the tier. */
  min: number;
  /** The most points in the tier, or null for the open top tier. */
  max: number | null;
};

/** How far a pod's points reach into its tier, and what is left to the next one. */
export type PodTierProgress = {
  tier: PodTier;
  /** Points above the tier's floor. */
  into: number;
  /** How many points the tier spans, or null for the open top tier. */
  span: number | null;
  /** The tier above, or null at the top of the ladder. */
  next: PodTier | null;
  /** How many more points the next tier needs, or null at the top of the ladder. */
  toNext: number | null;
  /** How many of the ten cells are filled. The top tier's bar is always full. */
  cells: number;
};

function cleanPoints(points: number): number {
  return Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
}

function tierAt(index: number): PodTier {
  const rung = POD_TIER_LADDER[index] ?? POD_TIER_LADDER[0]!;
  const nextRung = POD_TIER_LADDER[index + 1];
  return {
    tier: index + 1,
    title: rung.title,
    min: rung.from,
    max: nextRung ? nextRung.from - 1 : null,
  };
}

/** The tier a pod's points reach. A strange number reads as the first tier. */
export function podTierFor(points: number): PodTier {
  const value = cleanPoints(points);
  let index = 0;
  for (let rung = 0; rung < POD_TIER_LADDER.length; rung += 1) {
    if (POD_TIER_LADDER[rung]!.from <= value) index = rung;
  }
  return tierAt(index);
}

/** The tier with a number, counting from 1. A number off the ladder reads as the nearest rung. */
export function podTierByNumber(tier: number): PodTier {
  const value = Number.isFinite(tier) ? Math.trunc(tier) : 1;
  const index = Math.min(POD_TIER_LADDER.length - 1, Math.max(0, value - 1));
  return tierAt(index);
}

/** The title a tier wears. */
export function podTierTitle(tier: number): string {
  return podTierByNumber(tier).title;
}

/** How far the points reach into their tier. */
export function podTierProgress(points: number): PodTierProgress {
  const tier = podTierFor(points);
  const value = cleanPoints(points);
  const next = tier.max === null ? null : podTierByNumber(tier.tier + 1);
  const span = next ? next.min - tier.min : null;
  const into = value - tier.min;
  const cells = span ? Math.min(TIER_PROGRESS_CELLS, Math.floor((into / span) * TIER_PROGRESS_CELLS + 1e-6)) : TIER_PROGRESS_CELLS;
  return {
    tier,
    into,
    span,
    next,
    toNext: next ? Math.max(0, next.min - value) : null,
    cells,
  };
}

/** The points a tier holds: "0–99", "1,600–3,199" or "51,200 and up". */
export function podTierRangeLabel(tier: PodTier): string {
  if (tier.max === null) return `${tier.min.toLocaleString("en-US")} and up`;
  return `${tier.min.toLocaleString("en-US")}\u2013${tier.max.toLocaleString("en-US")}`;
}

/** "Tier 5 · Value Town". */
export function podTierLabel(tier: PodTier): string {
  return `Tier ${tier.tier} \u00b7 ${tier.title}`;
}
