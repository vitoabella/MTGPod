/**
 * The demo pod's trophies, worked out from its own games with the same rules the
 * API uses. Nothing is fetched or awarded from server code; the result is fixed
 * sample data shaped like `PodTrophiesResponse`.
 */
import type { GameAward, GameRecord, PlayerSummary, PodTrophiesResponse, TrophyState } from "@shared/api";
import { BUILT_TROPHIES, trophyById } from "@shared/trophies";
import { evaluateTrophies, gameThatCompletedTier } from "@shared/trophy-rules";

export type DemoTrophyData = {
  response: PodTrophiesResponse;
  /** The badges the game history shows, keyed by game id. */
  awardsByGame: Map<string, GameAward[]>;
};

const TROPHY_ORDER = new Map(BUILT_TROPHIES.map((trophy, index) => [trophy.id, index]));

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

  return {
    response: {
      trophies: [...BUILT_TROPHIES],
      awards,
      disabled: [],
      points: {
        total: podPoints + Object.values(playerPoints).reduce((sum, points) => sum + points, 0),
        pod: podPoints,
        players: playerPoints,
      },
    },
    awardsByGame,
  };
}
