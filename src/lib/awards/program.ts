/**
 * Puts an award together: the trophy definition from `shared/trophies.ts`, the
 * badge, the scene, the jingle, and the player's name when a player earned it.
 * The award screen plays these cards in order.
 */

import type { PlayerSummary, TrophyAwardEvent } from "@shared/api";
import {
  TROPHY_CATEGORY_LABELS,
  trophyById,
  type TrophyCategory,
  type TrophyOwner,
} from "@shared/trophies";

import { badgeFor, clampTier, type BadgeDrawing } from "./badges";
import { jingleFor, type Jingle } from "./jingles";
import { sceneFor, type AwardScene } from "./scenes";

export type AwardCard = {
  /** The event's id, unique per award. */
  id: string;
  trophyId: string;
  name: string;
  blurb: string;
  owner: TrophyOwner;
  category: TrophyCategory;
  categoryLabel: string;
  /** The step that was earned, counting the lowest as 0. */
  tier: number;
  tierCount: number;
  /** The step in words, for example "50 games". */
  tierLabel: string;
  points: number;
  playerId: string | null;
  /** The roster name, for a player trophy. */
  playerName: string | null;
  fromArchive: boolean;
  badge: BadgeDrawing;
  scene: AwardScene;
  jingle: Jingle;
};

export function formatPoints(points: number): string {
  return Math.round(points).toLocaleString("en-US");
}

/** "elder-dragon" to "Elder Dragon", for a trophy the app does not know. */
export function readableTrophyId(trophyId: string): string {
  const words = trophyId.replace(/[-_]+/g, " ").trim();
  if (!words) return "Trophy";
  return words.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function playerNameFor(players: readonly PlayerSummary[], playerId: string | null): string | null {
  if (!playerId) return null;
  return players.find((player) => player.id === playerId)?.name ?? "A player";
}

export function awardCardFor(
  award: TrophyAwardEvent,
  players: readonly PlayerSummary[] = [],
): AwardCard {
  const trophy = trophyById(award.trophyId);
  const tierCount = Math.max(1, trophy?.tiers.length ?? 0);
  const tier = clampTier(award.tier, tierCount);
  const category: TrophyCategory = trophy?.category ?? "moment";
  const owner: TrophyOwner = trophy?.owner ?? award.owner;

  return {
    id: award.id,
    trophyId: award.trophyId,
    name: trophy?.name ?? readableTrophyId(award.trophyId),
    blurb: trophy?.blurb ?? "",
    owner,
    category,
    categoryLabel: TROPHY_CATEGORY_LABELS[category],
    tier,
    tierCount,
    tierLabel: trophy?.tiers[tier]?.label ?? `Step ${tier + 1}`,
    points: award.points,
    playerId: award.playerId,
    playerName: playerNameFor(players, award.playerId),
    fromArchive: award.fromArchive,
    badge: badgeFor(award.trophyId, tier),
    scene: sceneFor(category, tier, tierCount),
    jingle: jingleFor(award.trophyId, tier),
  };
}

/** Every award as a playable card, in the order the API sent them. */
export function buildAwardCards(
  awards: readonly TrophyAwardEvent[],
  players: readonly PlayerSummary[] = [],
): AwardCard[] {
  return awards.map((award) => awardCardFor(award, players));
}

/** One line for a screen reader, used as the award screen's live summary. */
export function awardAnnouncement(card: AwardCard, index: number, total: number): string {
  const who = card.playerName ? ` to ${card.playerName}` : "";
  const step = card.tierCount > 1 ? `, step ${card.tier + 1} of ${card.tierCount}` : "";
  return `Trophy ${index + 1} of ${total}: ${card.name}${who}, ${card.tierLabel}${step}, ${formatPoints(card.points)} points.`;
}
