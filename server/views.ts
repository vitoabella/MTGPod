import {
  isFlavorTag,
  type BannerCharacter,
  type CommanderCard,
  type GameAward,
  type GameRecord,
  type PlayerProgress,
  type PlayerSummary,
  type PodSummary,
} from "../shared/api";
import { progressFor } from "../shared/level";
import { currentSeason, isIsoDate, seasonForDate } from "../shared/season";
import type { Accounts } from "./accounts";
import type { CommanderResolver } from "./commanders";
import type { StoredGame, StoredPlayer, StoredPod, Store } from "./store";

/** The comment on PodSummary.seasonIds and PodSummary.banner: recorded seasons plus the current one, newest first, and the scene the pod chose. */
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
    banner: { scene: pod.bannerScene },
  };
}

/**
 * A roster name as the web app shows it. `characters` holds the saved
 * character of each account that has chosen one: a claimed name stands in its
 * pod's banner as that character. `progress` holds the level, title and
 * experience of each account behind a claimed name; an unclaimed name carries
 * none of it.
 */
export function buildPlayerSummary(
  player: StoredPlayer,
  cards: ReadonlyMap<string, CommanderCard>,
  characters?: ReadonlyMap<string, BannerCharacter>,
  progress?: ReadonlyMap<string, PlayerProgress>,
): PlayerSummary {
  return {
    id: player.id,
    name: player.name,
    commander: player.commanderCardId ? (cards.get(player.commanderCardId) ?? null) : null,
    claimed: player.accountId !== null,
    tagline: player.tagline,
    accent: player.accent,
    // An unclaimed name has no account behind it, so the shadow stands in.
    character:
      player.accountId !== null && characters ? (characters.get(player.accountId) ?? null) : null,
    progress:
      player.accountId !== null && progress ? (progress.get(player.accountId) ?? null) : null,
  };
}

/** The saved character of every account with a claimed name among these roster names. */
export async function accountCharactersFor(
  store: Pick<Store, "accountCharacters">,
  players: readonly StoredPlayer[],
): Promise<Map<string, BannerCharacter>> {
  return store.accountCharacters(
    players.flatMap((player) => (player.accountId === null ? [] : [player.accountId])),
  );
}

/**
 * The level, title and experience of every claimed name among these roster
 * names, by account id. It costs two lookups whatever the size of the roster:
 * the accounts' IGNs, and one grouped sum of the points of every name each
 * account has claimed in every pod.
 */
export async function accountProgressFor(
  store: Pick<Store, "accountPoints">,
  accounts: Pick<Accounts, "igns">,
  players: readonly StoredPlayer[],
): Promise<Map<string, PlayerProgress>> {
  const accountIds = [
    ...new Set(players.flatMap((player) => (player.accountId === null ? [] : [player.accountId]))),
  ];
  if (accountIds.length === 0) return new Map();

  const [points, igns] = await Promise.all([
    store.accountPoints(accountIds),
    accounts.igns(accountIds),
  ]);

  return new Map(
    accountIds.map((accountId) => [
      accountId,
      progressFor(points.get(accountId) ?? 0, igns.get(accountId) ?? null),
    ]),
  );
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
    [player.commanderCardId].filter((id): id is string => typeof id === "string"),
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
