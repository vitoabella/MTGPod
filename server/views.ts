import {
  isFlavorTag,
  type CommanderCard,
  type GameAward,
  type GameRecord,
  type PlayerSummary,
  type PodSummary,
} from "../shared/api";
import { currentSeason, isIsoDate, seasonForDate } from "../shared/season";
import type { CommanderResolver } from "./commanders";
import type { StoredGame, StoredPlayer, StoredPod, Store } from "./store";

/** The comment on PodSummary.seasonIds: recorded seasons plus the current one, newest first. */
export async function buildPodSummary(store: Store, pod: StoredPod, now: Date): Promise<PodSummary> {
  const dates = await store.playedOnDates(pod.id);
  const seasonIds = new Set<string>();
  for (const date of dates) {
    if (isIsoDate(date)) seasonIds.add(seasonForDate(date).id);
  }
  seasonIds.add(currentSeason(now).id);

  return {
    slug: pod.slug,
    name: pod.name,
    tagline: pod.tagline,
    isPrivate: pod.isPrivate,
    // Season ids are YYYY-MM, so newest first is plain reverse order.
    seasonIds: [...seasonIds].sort().reverse(),
    skin: { accent: pod.accent, pattern: pod.pattern },
  };
}

export function buildPlayerSummary(
  player: StoredPlayer,
  cards: ReadonlyMap<string, CommanderCard>,
): PlayerSummary {
  return {
    id: player.id,
    name: player.name,
    commander: player.commanderCardId ? (cards.get(player.commanderCardId) ?? null) : null,
    claimed: player.accountId !== null,
    tagline: player.tagline,
    accent: player.accent,
    banner: {
      scene: player.bannerScene,
      character: player.bannerCharacter,
      // A card Scryfall can no longer show is left out, as the pinned commander was.
      commanders: player.showcaseCommanderCardIds
        .map((id) => cards.get(id))
        .filter((card): card is CommanderCard => card !== undefined),
    },
  };
}

export function buildGameRecord(
  game: StoredGame,
  cards: ReadonlyMap<string, CommanderCard>,
  awards: GameAward[] = [],
): GameRecord {
  return {
    id: game.id,
    playedOn: game.playedOn,
    createdAt: game.createdAt.toISOString(),
    winnerId: game.winnerId,
    table: [...game.table]
      .sort((first, second) => first.position - second.position)
      .map((seat) => ({
        playerId: seat.playerId,
        commander: seat.commanderCardId ? (cards.get(seat.commanderCardId) ?? null) : null,
        turnOneSolRing: seat.turnOneSolRing,
      })),
    flavor: game.flavor.filter(isFlavorTag),
    howWon: game.howWon,
    oneSidedness: game.oneSidedness,
    notes: game.notes,
    turnCount: game.turnCount,
    bracket: game.bracket,
    awards,
  };
}

export function commanderIdsInPlayers(players: readonly StoredPlayer[]): string[] {
  return players.flatMap((player) =>
    [player.commanderCardId, ...player.showcaseCommanderCardIds].filter(
      (id): id is string => typeof id === "string",
    ),
  );
}

export function commanderIdsInGames(games: readonly StoredGame[]): string[] {
  return games.flatMap((game) =>
    game.table
      .map((seat) => seat.commanderCardId)
      .filter((id): id is string => typeof id === "string"),
  );
}

/** Cached cards by id, for responses that should not touch the network. */
export async function commanderCards(
  commanders: Pick<CommanderResolver, "display">,
  ids: readonly string[],
): Promise<Map<string, CommanderCard>> {
  return commanders.display([...new Set(ids)]);
}
