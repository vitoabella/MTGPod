import {
  DEFAULT_PLAYER_CARD,
  isFlavorTag,
  type AccountDeck,
  type CommanderCard,
  type GameAward,
  type GameRecord,
  type PlayerCard,
  type PlayerDeck,
  type PlayerProgress,
  type PlayerSummary,
  type PodSummary,
} from "../shared/api";
import { progressFor } from "../shared/level";
import { podDeletionDue, podDeletionState, type PodDeletion, type PodDeletionRequester } from "../shared/pod-deletion";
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
    name: pod.name,
    tagline: pod.tagline,
    isPrivate: pod.isPrivate,
    // Season ids are YYYY-MM, so newest first is plain reverse order.
    seasonIds: [...seasonIds].sort().reverse(),
    skin: { accent: pod.accent, pattern: pod.pattern },
    banner: { scene: pod.bannerScene },
    timeZone: pod.timeZone,
    deletion: podDeletionOf(pod, now),
  };
}

/**
 * A pod's deletion as its pages show it, or null on a pod that no owner has
 * asked to delete. The owner who asked is named as they were when they asked,
 * so no account is looked up here.
 */
export function podDeletionOf(pod: StoredPod, now: Date): PodDeletion | null {
  const requestedAt = pod.deletionRequestedAt;
  if (requestedAt === null) return null;
  const requestedBy: PodDeletionRequester =
    pod.deletionRequestedByUserId !== null && pod.deletionRequestedByName !== null
      ? { kind: "account", name: pod.deletionRequestedByName }
      : { kind: "ownerLink" };
  return {
    requestedAt: requestedAt.toISOString(),
    dueAt: (podDeletionDue(pod) ?? requestedAt).toISOString(),
    deleted: podDeletionState(pod, now) === "deleted",
    requestedBy,
  };
}

/**
 * A roster name as the web app shows it. `cards` holds the saved player card
 * of each account that has one: a claimed name carries that card, or the
 * default one until its account saves a card. `progress` holds the level,
 * title and experience of each account behind a claimed name; an unclaimed
 * name carries no card of an account's and no progress. `firstPlayedOn` holds
 * the date of each name's first game in this pod, when the caller read it.
 * `decks` holds each name's decks, as `playerDecksFor` builds them.
 */
export function buildPlayerSummary(
  player: StoredPlayer,
  cards: ReadonlyMap<string, CommanderCard>,
  savedCards?: ReadonlyMap<string, PlayerCard>,
  progress?: ReadonlyMap<string, PlayerProgress>,
  firstPlayedOn?: ReadonlyMap<string, string> | null,
  decks?: ReadonlyMap<string, PlayerDeck[]>,
): PlayerSummary {
  return {
    id: player.id,
    name: player.name,
    commander: player.commanderCardId ? (cards.get(player.commanderCardId) ?? null) : null,
    decks: decks?.get(player.id) ?? [],
    claimed: player.accountId !== null,
    creator: player.isCreator,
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

/**
 * The decks of each of these roster names, by player id, oldest deck first.
 * A name somebody has claimed keeps the decks of the account behind it, which
 * are the same in every pod; a name nobody has claimed yet keeps its own, on
 * this pod. A deck whose commander is no longer in the cache is left out, as a
 * name's usual commander is when its card cannot be shown.
 */
export async function playerDecksFor(
  store: Pick<Store, "listPlayerDecks" | "listAccountDecks">,
  commanders: Pick<CommanderResolver, "display">,
  podId: string,
  players: readonly StoredPlayer[],
): Promise<Map<string, PlayerDeck[]>> {
  const unclaimed = players.filter((player) => player.accountId === null);
  const openNames = new Set(unclaimed.map((player) => player.id));
  const rows = (await store.listPlayerDecks(podId)).filter((deck) => openNames.has(deck.playerId));
  const accountIds = [...new Set(players.flatMap((player) => (player.accountId === null ? [] : [player.accountId])))];
  const accountRows = (
    await Promise.all(accountIds.map((accountId) => store.listAccountDecks(accountId)))
  ).flat();
  const cards = await commanderCards(commanders, [
    ...rows.map((deck) => deck.commanderCardId),
    ...accountRows.map((deck) => deck.commanderCardId),
  ]);

  const decks = new Map<string, PlayerDeck[]>();
  const add = (playerId: string, deck: PlayerDeck) => {
    const list = decks.get(playerId);
    if (list) list.push(deck);
    else decks.set(playerId, [deck]);
  };
  for (const row of rows) {
    const commander = cards.get(row.commanderCardId);
    if (!commander) continue;
    add(row.playerId, { id: row.id, nickname: row.nickname, commander });
  }
  for (const player of players) {
    if (player.accountId === null) continue;
    for (const row of accountRows) {
      if (row.userId !== player.accountId) continue;
      const commander = cards.get(row.commanderCardId);
      if (!commander) continue;
      add(player.id, { id: row.id, nickname: row.nickname, commander, link: row.link });
    }
  }
  return decks;
}

/**
 * The decks an account keeps on its profile, oldest first, as the web app
 * shows them. A deck whose commander is no longer in the cache is left out.
 */
export async function accountDecksFor(
  store: Pick<Store, "listAccountDecks">,
  commanders: Pick<CommanderResolver, "display">,
  userId: string,
): Promise<AccountDeck[]> {
  const rows = await store.listAccountDecks(userId);
  const cards = await commanderCards(commanders, rows.map((row) => row.commanderCardId));
  return rows.flatMap((row) => {
    const commander = cards.get(row.commanderCardId);
    return commander ? [{ id: row.id, nickname: row.nickname, link: row.link, commander }] : [];
  });
}

/**
 * A pod's roster as the web app shows it, with everything a name carries
 * beyond its commander: its account's player card, level and experience, the
 * date of its first game and its decks. `cards` holds the commanders the
 * caller has already read for the roster.
 */
export async function rosterSummaries(
  store: Pick<
    Store,
    | "accountCards"
    | "accountPoints"
    | "accountRecords"
    | "accountTrophyCounts"
    | "firstPlayedOnByPlayer"
    | "listPlayerDecks"
    | "listAccountDecks"
  >,
  accounts: Pick<Accounts, "identities" | "profiles">,
  commanders: Pick<CommanderResolver, "display">,
  podId: string,
  roster: readonly StoredPlayer[],
  cards: ReadonlyMap<string, CommanderCard>,
): Promise<PlayerSummary[]> {
  const [savedCards, progress, firstPlayedOn, decks] = await Promise.all([
    accountCardsFor(store, roster),
    accountProgressFor(store, accounts, roster),
    store.firstPlayedOnByPlayer(podId),
    playerDecksFor(store, commanders, podId, roster),
  ]);
  return roster.map((player) =>
    buildPlayerSummary(player, cards, savedCards, progress, firstPlayedOn, decks),
  );
}

/** One roster name with everything it carries, as `rosterSummaries` reads a whole roster. */
export async function playerSummary(
  store: Pick<
    Store,
    | "accountCards"
    | "accountPoints"
    | "accountRecords"
    | "accountTrophyCounts"
    | "firstPlayedOnByPlayer"
    | "listPlayerDecks"
    | "listAccountDecks"
  >,
  accounts: Pick<Accounts, "identities" | "profiles">,
  commanders: Pick<CommanderResolver, "display">,
  podId: string,
  player: StoredPlayer,
  cards: ReadonlyMap<string, CommanderCard>,
): Promise<PlayerSummary> {
  const [summary] = await rosterSummaries(store, accounts, commanders, podId, [player], cards);
  return summary ?? buildPlayerSummary(player, cards);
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
