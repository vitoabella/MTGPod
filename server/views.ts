import {
  DEFAULT_PLAYER_CARD,
  isFlavorTag,
  type CommanderCard,
  type GameAward,
  type GameRecord,
  type PlayerCard,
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
    timeZone: pod.timeZone,
  };
}

/**
 * A roster name as the web app shows it. `cards` holds the saved player card
 * of each account that has one: a claimed name carries that card, or the
 * default one until its account saves a card. `progress` holds the level,
 * title and experience of each account behind a claimed name; an unclaimed
 * name carries no card of an account's and no progress. `firstPlayedOn` holds
 * the date of each name's first game in this pod, when the caller read it.
 */
export function buildPlayerSummary(
  player: StoredPlayer,
  cards: ReadonlyMap<string, CommanderCard>,
  savedCards?: ReadonlyMap<string, PlayerCard>,
  progress?: ReadonlyMap<string, PlayerProgress>,
  firstPlayedOn?: ReadonlyMap<string, string> | null,
): PlayerSummary {
  return {
    id: player.id,
    name: player.name,
    commander: player.commanderCardId ? (cards.get(player.commanderCardId) ?? null) : null,
    claimed: player.accountId !== null,
    tagline: player.tagline,
    accent: player.accent,
    card:
      player.accountId !== null && savedCards
        ? (savedCards.get(player.accountId) ?? DEFAULT_PLAYER_CARD)
        : null,
    progress:
      player.accountId !== null && progress ? (progress.get(player.accountId) ?? null) : null,
    firstPlayedOn: firstPlayedOn?.get(player.id) ?? null,
  };
}

/** The saved player card of every account with a claimed name among these roster names. */
export async function accountCardsFor(
  store: Pick<Store, "accountCards">,
  players: readonly StoredPlayer[],
): Promise<Map<string, PlayerCard>> {
  return store.accountCards(
    players.flatMap((player) => (player.accountId === null ? [] : [player.accountId])),
  );
}

/**
 * The level, title and experience of every claimed name among these roster
 * names, by account id, with the facts of each account's player card: its
 * display name, its record and its trophies over every pod. It costs the same
 * handful of grouped lookups whatever the size of the roster.
 */
export async function accountProgressFor(
  store: Pick<Store, "accountPoints" | "accountRecords" | "accountTrophyCounts">,
  accounts: Pick<Accounts, "identities" | "profiles">,
  players: readonly StoredPlayer[],
): Promise<Map<string, PlayerProgress>> {
  const accountIds = [
    ...new Set(players.flatMap((player) => (player.accountId === null ? [] : [player.accountId]))),
  ];
  if (accountIds.length === 0) return new Map();

  const [points, records, trophies, identities, profiles] = await Promise.all([
    store.accountPoints(accountIds),
    store.accountRecords(accountIds),
    store.accountTrophyCounts(accountIds),
    accounts.identities(accountIds),
    accounts.profiles(accountIds),
  ]);

  return new Map(
    accountIds.map((accountId) => [
      accountId,
      progressFor(points.get(accountId) ?? 0, {
        accountId: identities.get(accountId)?.accountId ?? null,
        displayName: identities.get(accountId)?.displayName ?? profiles.get(accountId)?.name ?? "",
        games: records.get(accountId)?.games ?? 0,
        wins: records.get(accountId)?.wins ?? 0,
        trophies: trophies.get(accountId) ?? 0,
      }),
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
