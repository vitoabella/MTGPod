/**
 * The arcade scene kit: one scene per trophy category.
 *
 * A scene is the stage furniture behind the badge, not a copy of it. Each
 * trophy borrows its category's scene and brings its own palette, badge and
 * name, and a higher step asks the scene for a brighter variant through
 * `intensity`.
 */

import type { TrophyCategory } from "@shared/trophies";

export type SceneKind =
  /** A banner of cells rises into place. */
  | "banner"
  /** A burst of mana pips.
   */
  | "burst"
  /** A table that lights up row by row. */
  | "table"
  /** A scanline wipe across the screen. */
  | "scan"
  /** A ladder of wins that climbs. */
  | "ladder"
  /** A boss-defeat flash and a drained bar. */
  | "boss"
  /** A pedestal that the trophy lands on. */
  | "pedestal";

export type AwardScene = {
  category: TrophyCategory;
  kind: SceneKind;
  /** The beats the scene plays, in words. */
  beats: string;
  /** 1 is quiet, 2 is brighter, 3 is the brightest version. */
  intensity: number;
};

const SCENE_BY_CATEGORY: Record<TrophyCategory, { kind: SceneKind; beats: string }> = {
  milestone: { kind: "banner", beats: "A banner of cells rises into place." },
  variety: { kind: "burst", beats: "Mana pips burst outward from the badge." },
  together: { kind: "table", beats: "A table lights one seat at a time." },
  moment: { kind: "scan", beats: "A scanline wipes down the screen." },
  streak: { kind: "ladder", beats: "A ladder of rungs climbs and lights." },
  domination: { kind: "boss", beats: "The screen flashes and shakes as the boss bar empties." },
  mastery: { kind: "pedestal", beats: "A pedestal rises and the trophy lands on it." },
};

export const SCENE_KINDS: readonly SceneKind[] = [
  "banner",
  "burst",
  "table",
  "scan",
  "ladder",
  "boss",
  "pedestal",
];

/** The scene for a category and step. Higher steps get a brighter variant. */
export function sceneFor(category: TrophyCategory, tier = 0, tierCount = 1): AwardScene {
  const { kind, beats } = SCENE_BY_CATEGORY[category];
  const steps = Math.max(1, Math.floor(tierCount));
  const step = Math.min(Math.max(0, Math.floor(Number.isFinite(tier) ? tier : 0)), steps - 1);
  const intensity = steps <= 1 ? 1 : 1 + Math.round((step / (steps - 1)) * 2);

  return { category, kind, beats, intensity: Math.min(3, Math.max(1, intensity)) };
}
