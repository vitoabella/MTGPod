/**
 * The badges beside a pod's name: the pod's own rarest trophies, then one
 * placeholder for the rest of its own trophies.
 */
import type { TrophyState } from "@shared/api";

/** How many of the pod's own earned trophies stand beyond the badges shown. */
export function moreTrophiesCount(shown: number, podTrophyCount: number): number {
  return Math.max(0, podTrophyCount - shown);
}

/** The placeholder's accessible name: what it counts and where it leads. */
export function moreTrophiesLabel(count: number): string {
  return `${count} more ${count === 1 ? "trophy" : "trophies"}. Go to the trophy room`;
}

/** How many earned trophies belong to the pod itself, rather than to its players. */
export function podTrophyCount(awards: readonly TrophyState[]): number {
  return awards.filter((award) => award.owner === "pod").length;
}
