/**
 * The demo pod's trophies, worked out from its own games with the same rules the
 * API uses. Nothing is fetched or awarded from server code; the result is fixed
 * sample data shaped like `PodTrophiesResponse`.
 */
import type {
  GameAward,
  GameRecord,
  PlayerSummary,
  PodTrophiesResponse,
  TrophyRarity,
  TrophyState,
} from "@shared/api";
import { BUILT_TROPHIES, trophyById } from "@shared/trophies";
import { evaluateTrophies, gameThatCompletedTier } from "@shared/trophy-rules";

export type DemoTrophyData = {
  response: PodTrophiesResponse;
  /** The badges the game history shows, keyed by game id. */
  awardsByGame: Map<string, GameAward[]>;
};

const TROPHY_ORDER = new Map(BUILT_TROPHIES.map((trophy, index) => [trophy.id, index]));

/**
 * Sample rarity for the demonstration: how many of the 14 ranked pods hold each
 * trophy. Elder Dragon is held by a single pod, so the demo's rarest plaque has
 * something rare to show. Every trophy missing from this table is held by none.
 */
const DEMO_RARITY_COUNTS: Record<string, number> = {
  "rule-0": 14,
  "the-99": 9,
  "elder-dragon": 1,
  "command-zone": 7,
  wubrg: 2,
  "anyone-can-win": 3,
  "arch-nemesis": 8,
  "hat-trick": 6,
  "turn-1-sol-ring": 5,
  blowout: 9,
  "down-to-the-wire": 4,
  saga: 10,
  "combo-off": 6,
  battlecruiser: 3,
  "first-win": 12,
  grinder: 9,
  winner: 4,
  "on-a-roll": 3,
  boogeyman: 2,
  archenemy: 2,
  "the-general": 1,
  brewer: 5,
};

/** The demo's ranked pods, for the sample rarity counts. */
const DEMO_RANKED_PODS = 14;

/** The demo's fixed rarity, in the shape the API answers with. */
export const DEMO_RARITY: TrophyRarity = {
  rankedPods: DEMO_RANKED_PODS,
  podsByTrophy: Object.fromEntries(
    BUILT_TROPHIES.map((trophy) => [
      trophy.id,
      Math.min(DEMO_RARITY_COUNTS[trophy.id] ?? 0, DEMO_RANKED_PODS),
    ]),
  ),
};

export function computeDemoTrophies(
  players: readonly PlayerSummary[],
  games: readonly GameRecord[],
): DemoTrophyData {
  const roster = players.map((player) => ({ id: player.id }));
  const progress = evaluateTrophies(roster, games).filter((entry) => entry.tier >= 0);
  const gamesById = new Map(games.map((game) => [game.id, game]));
  const fallbackEarnedAt = games[0]?.createdAt ?? "2026-01-01T00:00:00.000Z";

  const awards: TrophyState[] = progress.map((entry) => {
    const definition = trophyById(entry.trophyId);
    const firstGameId = gameThatCompletedTier(entry.trophyId, entry.playerId, roster, games, 0);
    const firstGame = firstGameId ? gamesById.get(firstGameId) : undefined;
    return {
      trophyId: entry.trophyId,
      owner: entry.owner,
      playerId: entry.playerId,
      tier: entry.tier,
      points: definition?.tiers[entry.tier]?.points ?? 0,
      earnedAt: firstGame?.createdAt ?? fallbackEarnedAt,
      fromArchive: false,
    };
  });

  const awardsByGame = new Map<string, GameAward[]>();
  for (const entry of progress) {
    const gameId = gameThatCompletedTier(entry.trophyId, entry.playerId, roster, games, entry.tier);
    if (!gameId) continue;
    const list = awardsByGame.get(gameId) ?? [];
    list.push({
      trophyId: entry.trophyId,
      owner: entry.owner,
      playerId: entry.playerId,
      tier: entry.tier,
    });
    awardsByGame.set(gameId, list);
  }

  for (const list of awardsByGame.values()) {
    list.sort(
      (first, second) =>
        (TROPHY_ORDER.get(first.trophyId) ?? Number.MAX_SAFE_INTEGER) -
          (TROPHY_ORDER.get(second.trophyId) ?? Number.MAX_SAFE_INTEGER) ||
        (first.playerId ?? "").localeCompare(second.playerId ?? ""),
    );
  }

  let podPoints = 0;
  const playerPoints: Record<string, number> = {};
  for (const award of awards) {
    if (award.owner === "pod") {
      podPoints += award.points;
    } else if (award.playerId) {
      playerPoints[award.playerId] = (playerPoints[award.playerId] ?? 0) + award.points;
    }
  }
  // The pod's points include the trophies its players earned in this pod.
  const combinedPoints =
    podPoints + Object.values(playerPoints).reduce((sum, points) => sum + points, 0);

  return {
    response: {
      awards,
      points: {
        pod: combinedPoints,
        players: playerPoints,
      },
      // Sample data: the demo pod is not ranked against real pods.
      rarity: DEMO_RARITY,
    },
    awardsByGame,
  };
}
