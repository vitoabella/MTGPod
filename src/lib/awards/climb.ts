/**
 * What the climb screen shows: the rows of the board around a pod that just
 * moved, the steps it takes, the rungs of a promotion's ladder and the words
 * that go with them. The screen itself only times and draws; everything it
 * draws is worked out here.
 */
import type { LeaderboardEntry } from "@shared/api";
import { podTierByNumber, podTierRangeLabel } from "@shared/pod-tier";

import { placesGained, type BoardMovement } from "@/lib/board-movement";

/** The most pods the climb shows being passed. A longer climb shows the ones nearest the new place. */
export const MAX_SHOWN_PASSED = 4;

/** The most rungs the promotion ladder draws, counting both ends and the gap. An odd number, so both ends keep the same count. */
export const MAX_LADDER_RUNGS = 9;

export type ClimbRow =
  | {
      kind: "pod";
      key: string;
      slug: string;
      name: string;
      points: number;
      rank: number;
      /** True for the pod that moved. */
      mover: boolean;
    }
  | {
      /** Stands for the pods a long climb passed but does not draw. */
      kind: "more";
      key: string;
      count: number;
    };

export type ClimbWindow = {
  /** The rows, top of the board first, with the moving pod where it stood before the save. */
  rows: ClimbRow[];
  /** The moving pod's slot at the start of the climb. */
  startSlot: number;
  /** The moving pod's slot once it has landed. */
  endSlot: number;
};

function podRow(entry: LeaderboardEntry, mover = false): ClimbRow {
  return {
    kind: "pod",
    key: `pod:${entry.pod.slug}`,
    slug: entry.pod.slug,
    name: entry.pod.name,
    points: entry.points,
    rank: entry.rank,
    mover,
  };
}

/**
 * The rows the climb draws: the pod, the pods it passed (the nearest its new
 * place first), one pod above where it lands and one below where it began. A
 * climb too long to draw whole stands for the rest with a "more" row. Without
 * a board to read, the moving pod climbs alone.
 */
export function climbWindow(board: readonly LeaderboardEntry[] | null, movement: BoardMovement): ClimbWindow {
  const mover: ClimbRow = {
    kind: "pod",
    key: `pod:${movement.slug}`,
    slug: movement.slug,
    name: movement.name,
    points: movement.from?.points ?? 0,
    rank: movement.from?.rank ?? movement.to.rank,
    mover: true,
  };
  if (!board) return { rows: [mover], startSlot: 0, endSlot: 0 };

  const toIndex = board.findIndex((entry) => entry.pod.slug === movement.slug);
  if (toIndex < 0) return { rows: [mover], startSlot: 0, endSlot: 0 };

  const above = toIndex > 0 ? board[toIndex - 1] : null;
  const passedSlugs = new Set(movement.passed.map((pod) => pod.slug));
  // The pods it passed, as the board lists them now: nearest the new place first.
  const passed = board.filter((entry) => passedSlugs.has(entry.pod.slug));
  const shown = passed.slice(0, MAX_SHOWN_PASSED);
  const hidden = passed.length - shown.length;
  // The first pod below the new place that the mover never stood above.
  const below = board.slice(toIndex + 1).find((entry) => !passedSlugs.has(entry.pod.slug)) ?? null;

  const rows: ClimbRow[] = [];
  if (above) rows.push(podRow(above));
  for (const entry of shown) rows.push(podRow(entry));
  if (hidden > 0) rows.push({ kind: "more", key: "more", count: hidden });
  const startSlot = rows.length;
  rows.push(mover);
  if (below) rows.push(podRow(below));

  return { rows, startSlot, endSlot: above ? 1 : 0 };
}

/** The rows a debut draws: the pod, the pod above where it lands and up to two below. */
export function debutWindow(board: readonly LeaderboardEntry[] | null, movement: BoardMovement): ClimbWindow {
  const mover: ClimbRow = {
    kind: "pod",
    key: `pod:${movement.slug}`,
    slug: movement.slug,
    name: movement.name,
    points: movement.to.points,
    rank: movement.to.rank,
    mover: true,
  };
  if (!board) return { rows: [mover], startSlot: 0, endSlot: 0 };
  const toIndex = board.findIndex((entry) => entry.pod.slug === movement.slug);
  if (toIndex < 0) return { rows: [mover], startSlot: 0, endSlot: 0 };

  const rows: ClimbRow[] = [];
  const above = toIndex > 0 ? board[toIndex - 1] : null;
  if (above) rows.push(podRow(above));
  const endSlot = rows.length;
  rows.push(mover);
  for (const entry of board.slice(toIndex + 1, toIndex + 3)) rows.push(podRow(entry));
  return { rows, startSlot: endSlot, endSlot };
}

/** Where the moving pod stands after each step of the climb, its points shared out over the steps. */
export function climbSteps(movement: BoardMovement): { rank: number; points: number }[] {
  const steps = placesGained(movement);
  if (!movement.from || steps <= 0) return [];
  const each = Math.floor(movement.gained / steps);
  const remainder = movement.gained - each * steps;
  let points = movement.from.points;
  return Array.from({ length: steps }, (_, index) => {
    points += each + (index === steps - 1 ? remainder : 0);
    return { rank: movement.from!.rank - index - 1, points };
  });
}

export type LadderRung = {
  tier: number;
  /** True for the rung that stands for the tiers a long promotion leaves out. */
  gap: boolean;
};

/**
 * The rungs a promotion's ladder draws, from the tier left to the tier
 * reached. A promotion too long to draw whole keeps three rungs at each end
 * and one gap between them.
 */
export function ladderRungs(fromTier: number, toTier: number): LadderRung[] {
  const low = Math.min(fromTier, toTier);
  const high = Math.max(fromTier, toTier);
  const count = high - low + 1;
  if (count <= MAX_LADDER_RUNGS) {
    return Array.from({ length: count }, (_, index) => ({ tier: low + index, gap: false }));
  }
  const kept = (MAX_LADDER_RUNGS - 1) / 2;
  const rungs: LadderRung[] = [];
  for (let tier = low; tier < low + kept; tier += 1) rungs.push({ tier, gap: false });
  rungs.push({ tier: low + kept, gap: true });
  for (let tier = high - kept + 1; tier <= high; tier += 1) rungs.push({ tier, gap: false });
  return rungs;
}

/** "All time" or "This season · Sep–Dec 2026": the board the climb is played on. */
export function climbScopeText(movement: BoardMovement, seasonText: string): string {
  return movement.scope === "all" ? "All-time board" : `This season · ${seasonText}`;
}

/** The words over the climb once it lands. */
export function climbHeadline(movement: BoardMovement): string {
  if (movement.kind === "debut") return "On the board";
  const places = placesGained(movement);
  return places === 1 ? "Up 1 place" : `Up ${places} places`;
}

/** The line under a promotion's banner: its points and the rise. */
export function promotionMeta(movement: BoardMovement): string {
  const range = podTierRangeLabel(podTierByNumber(movement.to.tier));
  return `${range} points · ${climbHeadline(movement)}`;
}

/** One line for a screen reader, used as the climb screen's live summary. */
export function climbAnnouncement(movement: BoardMovement, ordinal: (value: number) => string): string {
  const board = movement.scope === "all" ? "the all-time board" : "this season's board";
  const where = `${ordinal(movement.to.rank)} on ${board}`;
  const points = `${movement.to.points.toLocaleString("en-US")} points`;
  if (movement.kind === "debut") {
    return `${movement.name} is on the board: ${where}, with ${points}.`;
  }
  const passed = movement.passed.length > 0 ? ` It passed ${movement.passed.map((pod) => pod.name).join(", ")}.` : "";
  const promoted =
    movement.kind === "promotion" ? ` It rose to Tier ${movement.to.tier}, ${podTierByNumber(movement.to.tier).title}.` : "";
  return `${movement.name} moved up to ${where}, with ${points}.${passed}${promoted}`;
}
