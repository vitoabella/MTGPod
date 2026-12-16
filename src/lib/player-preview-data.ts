/** The small facts a player preview needs, shaped from the page's data. */
import type { CommanderCard, PlayerSummary, PodTrophiesResponse } from "@shared/api";
import { trophyById, type TrophyDefinition } from "@shared/trophies";
import type { PlayerOverview } from "@shared/stats";

export type PreviewCommander = {
  commander: CommanderCard;
  games: number;
  wins: number;
};

export type PreviewTrophy = {
  trophyId: string;
  definition: TrophyDefinition;
  tier: number;
  tierLabel: string;
};

export type PlayerPreviewData = {
  player: PlayerSummary;
  games: number;
  wins: number;
  rate: number;
  commanders: PreviewCommander[];
  points: number;
  trophies: PreviewTrophy[];
};

/** The preview's top three commanders and three most valuable earned player trophies. */
export function buildPlayerPreview(
  player: PlayerSummary,
  overview: PlayerOverview,
  trophies: PodTrophiesResponse | null,
): PlayerPreviewData {
  const earned = (trophies?.awards ?? [])
    .filter((award) => award.owner === "player" && award.playerId === player.id)
    .flatMap((award) => {
      const definition = trophyById(award.trophyId);
      if (!definition) return [];
      return [
        {
          trophyId: award.trophyId,
          definition,
          tier: award.tier,
          tierLabel: definition.tiers[award.tier]?.label ?? `Step ${award.tier + 1}`,
          points: award.points,
        },
      ];
    })
    .sort((first, second) => second.points - first.points || first.definition.name.localeCompare(second.definition.name))
    .slice(0, 3)
    .map((entry) => ({
      trophyId: entry.trophyId,
      definition: entry.definition,
      tier: entry.tier,
      tierLabel: entry.tierLabel,
    }));

  return {
    player,
    games: overview.games,
    wins: overview.wins,
    rate: overview.rate,
    commanders: overview.commanders.slice(0, 3).map((line) => ({
      commander: line.commander,
      games: line.games,
      wins: line.wins,
    })),
    points: trophies?.points.players[player.id] ?? 0,
    trophies: earned,
  };
}
