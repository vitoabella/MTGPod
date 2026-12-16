/**
 * The developer trophy gallery's logic. It is deliberately pure and free of
 * API calls: the gallery only needs the decided trophy list and made-up events
 * for the award screen.
 *
 * Nothing here is linked from the site. The page that imports it is registered
 * only while `import.meta.env.DEV` is true, so a production build leaves both
 * the page and this module out.
 */

import type { PlayerSummary, TrophyAwardEvent } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";
import {
  TROPHIES,
  TROPHY_CATEGORY_LABELS,
  type TrophyCategory,
  type TrophyDefinition,
} from "@shared/trophies";

/** The category order the gallery draws, matching the trophy list's own order. */
export const GALLERY_CATEGORIES: readonly TrophyCategory[] = [
  "milestone",
  "variety",
  "together",
  "moment",
  "streak",
  "domination",
  "mastery",
];

/** The made-up player a player trophy is previewed with. */
export const DEV_PLAYER: PlayerSummary = {
  id: "dev-test-pilot",
  name: "Test Pilot",
  commander: null,
  claimed: false,
  tagline: null,
  accent: null,
  banner: EMPTY_BANNER,
};

export const DEV_PLAYERS: PlayerSummary[] = [DEV_PLAYER];

/** The fake game every preview award belongs to. */
export const DEV_AWARD_GAME_ID = "dev-gallery-game";
/** A fixed moment, so a preview event is the same every time it is built. */
export const DEV_AWARD_EARNED_AT = "2026-01-01T00:00:00.000Z";

export type TrophyGroup = {
  category: TrophyCategory;
  label: string;
  trophies: TrophyDefinition[];
};

/** Every trophy, in category order, with empty categories left out. */
export function groupTrophies(trophies: readonly TrophyDefinition[] = TROPHIES): TrophyGroup[] {
  return GALLERY_CATEGORIES.map((category) => ({
    category,
    label: TROPHY_CATEGORY_LABELS[category],
    trophies: trophies.filter((trophy) => trophy.category === category),
  })).filter((group) => group.trophies.length > 0);
}

/** Clamp a chosen step to the trophy's own steps. */
export function clampGalleryTier(tier: number, tierCount: number): number {
  const count = Math.max(1, Math.floor(Number.isFinite(tierCount) ? tierCount : 1));
  if (!Number.isFinite(tier)) return 0;
  return Math.min(Math.max(0, Math.floor(tier)), count - 1);
}

/**
 * One award event for a trophy and step, ready for `AwardScreen`. A player
 * trophy is attributed to the made-up player; a pod trophy has no player.
 */
export function previewAward(trophy: TrophyDefinition, tier = 0): TrophyAwardEvent {
  const step = clampGalleryTier(tier, trophy.tiers.length);
  return {
    id: `dev-award:${trophy.id}:${step}`,
    trophyId: trophy.id,
    owner: trophy.owner,
    playerId: trophy.owner === "player" ? DEV_PLAYER.id : null,
    tier: step,
    points: trophy.tiers[step]?.points ?? 0,
    gameId: DEV_AWARD_GAME_ID,
    earnedAt: DEV_AWARD_EARNED_AT,
    fromArchive: false,
  };
}

/** The lowest step of every built trophy, in the trophy list's order. */
export function playAllAwards(
  trophies: readonly TrophyDefinition[] = TROPHIES,
): TrophyAwardEvent[] {
  return trophies.filter((trophy) => trophy.built).map((trophy) => previewAward(trophy, 0));
}

export function builtTrophyCount(trophies: readonly TrophyDefinition[] = TROPHIES): number {
  return trophies.filter((trophy) => trophy.built).length;
}
