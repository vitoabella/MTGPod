import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, lte, ne, sql } from "drizzle-orm";

import type {
  AccountSettings,
  BannerScene,
  CommanderCard,
  ManaColor,
  PlayerCard,
  PlayerRecord,
  PodAccent,
  PodPattern,
  PodRole,
  ProfileVisibility,
  SiteCounts,
  StatsVisibility,
  TrophyRarity,
} from "../shared/api";
import { BUILT_TROPHIES, type TrophyOwner } from "../shared/trophies";
import { DEFAULT_ACCOUNT_SETTINGS } from "../shared/api";
import { normalizePodName } from "../shared/pod-name";
import type { Database } from "./db";
import {
  accountCards,
  accountDecks,
  accountSettings,
  commanders,
  gamePlayers,
  games,
  playerDecks,
  players,
  podMembers,
  pods,
  trophyAwards,
  type AccountCardRow,
  type GameRow,
  type PodMemberRow,
  type TrophyAwardRow,
} from "./schema";

export type StoredPod = {
  id: string;
  /** The pod's name, `DisplayName#HashtagName`, in the casing its owner typed. It is also the pod's address. */
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  accent: PodAccent;
  pattern: PodPattern;
  /** The scene the pod's banner is set in. */
  bannerScene: BannerScene;
  /** The pod's locality: an IANA time zone name, or "UTC" (GMT+00) until the owner picks another. */
  timeZone: string;
  ownerKeyHash: string;
  /** SHA-256 hex of the invite link's key, or null for a pod made before invite links existed. */
  inviteKeyHash: string | null;
  /** True while the site's administrator keeps the pod off the Pods board. */
  hiddenFromLeaderboard: boolean;
  /**
   * When an owner asked to delete the pod, or null while none has. From then
   * the pod is archived until an owner cancels or the pod is deleted
   * (shared/pod-deletion.ts).
   */
  deletionRequestedAt: Date | null;
  /**
   * When the pod is deleted: the moment it was asked for when the owner who
   * asked was the only one in the pod, POD_DELETION_DAYS days later otherwise,
   * and null while no owner has asked or for a deletion asked for before this
   * was kept.
   */
  deletionDueAt: Date | null;
  /** The account that asked to delete the pod, or null for an owner who holds only the owner link. */
  deletionRequestedByUserId: string | null;
  /** How the owner who asked was named at the time: an account's ID or display name, or null for the owner link. */
  deletionRequestedByName: string | null;
  /** Null until trophies have been worked out for this pod. */
  trophiesStartedAt: Date | null;
  createdAt: Date;
};

export type StoredAward = {
  id: string;
  podId: string;
  trophyId: string;
  owner: TrophyOwner;
  playerId: string | null;
  ownerKey: string;
  tier: number;
  gameId: string | null;
  firstEarnedAt: Date;
  earnedAt: Date;
  fromArchive: boolean;
};

export type AwardInput = {
  podId: string;
  trophyId: string;
  owner: TrophyOwner;
  playerId: string | null;
  ownerKey: string;
  tier: number;
  gameId: string | null;
  /** When the trophy was first earned; defaults to earnedAt for a new award. */
  firstEarnedAt?: Date;
  earnedAt: Date;
  fromArchive: boolean;
};

export type StoredPlayer = {
  id: string;
  podId: string;
  name: string;
  /** A line the player chose for their page. */
  tagline: string | null;
  /** The player's own accent, or null for the pod's accent. */
  accent: PodAccent | null;
  commanderCardId: string | null;
  /** The account that claimed this roster name, if any. */
  accountId: string | null;
  claimedAt: Date | null;
  /** True for the one roster name the pod's creator claimed as their own when the pod was made. */
  isCreator: boolean;
  /**
   * The points this name counts for now. Kept up to date when the pod's
   * trophies are worked out, so an account's experience is one grouped sum.
   */
  points: number;
  claimTokenHash: string | null;
  claimTokenCreatedAt: Date | null;
  createdAt: Date;
};

/** The player card an account has saved. There is one for each account that has saved a card. */
export type StoredAccountCard = {
  userId: string;
  card: PlayerCard;
  updatedAt: Date;
};

/** An account's settings. There is one for each account that has changed a setting. */
export type StoredAccountSettings = {
  userId: string;
  profileVisibility: ProfileVisibility;
  showPods: boolean;
  statsVisibility: StatsVisibility;
  updatedAt: Date;
};

/** The settings the API answers for a saved row, or the defaults while the account has changed none. */
export function accountSettingsOf(saved: StoredAccountSettings | null): AccountSettings {
  return saved
    ? {
        profileVisibility: saved.profileVisibility,
        showPods: saved.showPods,
        statsVisibility: saved.statsVisibility,
      }
    : { ...DEFAULT_ACCOUNT_SETTINGS };
}

export type StoredMember = {
  podId: string;
  userId: string;
  role: PodRole;
  createdAt: Date;
};

export type StoredSeat = {
  playerId: string;
  commanderCardId: string | null;
  /** True when this player had a turn 1 Sol Ring in this game. */
  turnOneSolRing: boolean;
  /** Seat order at the table, zero-based. */
  position: number;
};

export type StoredDeck = {
  id: string;
  playerId: string;
  /** The commander the deck is built around, as a Scryfall card id. */
  commanderCardId: string;
  /** The player's own name for the deck, or null when they gave it none. */
  nickname: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type DeckInput = {
  playerId: string;
  commanderCardId: string;
  nickname: string | null;
};

/** A deck an account keeps on its profile. */
export type StoredAccountDeck = {
  id: string;
  userId: string;
  /** The commander the deck is built around, as a Scryfall card id. */
  commanderCardId: string;
  /** The player's own name for the deck, or null when they gave it none. */
  nickname: string | null;
  /** An http or https address of the deck's list, video or primer, or null. */
  link: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AccountDeckInput = {
  userId: string;
  commanderCardId: string;
  nickname: string | null;
  link: string | null;
};

/** The two parts of a deck its account may change once the commander is chosen. */
export type AccountDeckChange = {
  nickname: string | null;
  link: string | null;
};

export type StoredGame = {
  id: string;
  podId: string;
  playedOn: string;
  winnerId: string;
  flavor: string[];
  howWon: string | null;
  notes: string | null;
  oneSidedness: number | null;
  turnCount: number | null;
  /** The bracket the table played at, 1.0 to 5.0 in tenths, or null. */
  bracket: number | null;
  /** The key of the save request that created this game, if it carried one. */
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** Ordered by seat. */
  table: StoredSeat[];
};

export type GameInput = {
  playedOn: string;
  winnerId: string;
  howWon: string | null;
  notes: string | null;
  oneSidedness: number | null;
  turnCount: number;
  /** The bracket the table played at, 1.0 to 5.0 in tenths, or null. */
  bracket: number | null;
  table: StoredSeat[];
};

/** A roster name is already taken in this pod. */
export class PlayerNameConflictError extends Error {
  constructor() {
    super("A player with that name is already on the roster.");
    this.name = "PlayerNameConflictError";
  }
}

/** Another pod already uses this name, ignoring case. */
export class PodNameConflictError extends Error {
  constructor() {
    super("That pod name is already taken.");
    this.name = "PodNameConflictError";
  }
}

/** A roster name already keeps a deck with this commander and nickname. */
export class DeckConflictError extends Error {
  constructor() {
    super("This player already has a deck with that commander and nickname.");
    this.name = "DeckConflictError";
  }
}

/**
 * Everything the routes need from storage. The Drizzle implementation lives in
 * this file; tests use the in-memory one in store-memory.ts.
 */
export interface Store {
  /** True when a pod already holds this name, ignoring case. */
  podNameTaken(name: string): Promise<boolean>;
  createPod(input: {
    name: string;
    tagline: string | null;
    isPrivate: boolean;
    ownerKeyHash: string;
    /** The hash of the invite link's key. Left out by a caller that makes a pod without one. */
    inviteKeyHash?: string | null;
    players: { name: string; commanderCardId: string | null }[];
    /** The place in `players` of the name the creator claims as their own, or null for none. */
    claimedPlayerIndex?: number | null;
  }): Promise<{ pod: StoredPod; players: StoredPlayer[] }>;

  /** The pod with this name, ignoring case, or null. */
  findPodByName(name: string): Promise<StoredPod | null>;
  findPodsByIds(ids: string[]): Promise<StoredPod[]>;
  listPods(): Promise<StoredPod[]>;
  /** The pods whose name contains the text, ignoring case, newest first. */
  searchPods(query: string): Promise<StoredPod[]>;
  /** Hides a pod from the Pods board, or lets it back. Null when there is no such pod. */
  setPodHidden(podId: string, hidden: boolean): Promise<StoredPod | null>;
  /** Gives the pod a new invite link's key hash, which stops the earlier link. Null when there is no such pod. */
  setInviteKeyHash(podId: string, inviteKeyHash: string): Promise<StoredPod | null>;
  /**
   * Marks the pod as one an owner asked to delete, which archives it, or clears
   * the mark when an owner cancels. `dueAt` is when the pod is deleted: the
   * same moment as `requestedAt` when the owner who asked was the only one in
   * the pod, and POD_DELETION_DAYS days later otherwise. `byUserId` and
   * `byName` are both null for an owner who holds only the owner link. Null
   * when there is no such pod.
   */
  setPodDeletion(
    podId: string,
    deletion: { requestedAt: Date; dueAt: Date; byUserId: string | null; byName: string | null } | null,
  ): Promise<StoredPod | null>;
  /**
   * Changes a pod. A new name must be free: `PodNameConflictError` is thrown
   * when another pod already holds it, ignoring case.
   */
  updatePod(
    podId: string,
    changes: {
      name?: string;
      tagline?: string | null;
      isPrivate?: boolean;
      accent?: PodAccent;
      pattern?: PodPattern;
      bannerScene?: BannerScene;
      timeZone?: string;
    },
  ): Promise<StoredPod | null>;
  markTrophiesStarted(podId: string, at: Date): Promise<StoredPod | null>;

  /** The player card an account has saved, or null while it carries the default one. */
  findAccountCard(userId: string): Promise<StoredAccountCard | null>;
  /** The saved player card of each of these accounts that has one, by account id. */
  accountCards(userIds: readonly string[]): Promise<Map<string, PlayerCard>>;
  /** Saves the account's player card. It is always saved as a whole. */
  setAccountCard(userId: string, card: PlayerCard, updatedAt: Date): Promise<StoredAccountCard>;
  /** The account's settings, or null while every one of them is still the default. */
  findAccountSettings(userId: string): Promise<StoredAccountSettings | null>;
  /** Saves the account's settings. They are always saved together. */
  setAccountSettings(
    userId: string,
    settings: AccountSettings,
    updatedAt: Date,
  ): Promise<StoredAccountSettings>;

  findMember(podId: string, userId: string): Promise<StoredMember | null>;
  listMembers(podId: string): Promise<StoredMember[]>;
  membershipsForUser(userId: string): Promise<StoredMember[]>;
  /** Adds the account, or changes the role if it is already a member. */
  upsertMember(podId: string, userId: string, role: PodRole): Promise<StoredMember>;
  /** Adds a member only when the account is not one yet; null when it already is. */
  addMember(podId: string, userId: string, role: PodRole): Promise<StoredMember | null>;
  updateMemberRole(podId: string, userId: string, role: PodRole): Promise<StoredMember | null>;
  removeMember(podId: string, userId: string): Promise<boolean>;

  listAwards(podId: string): Promise<StoredAward[]>;
  awardsForGames(podId: string, gameIds: string[]): Promise<StoredAward[]>;
  /**
   * How many pods hold each trophy: one grouped count over the pods with at
   * least `minGames` recorded games. Every awarded trophy is present, with 0
   * when none of those pods holds it.
   */
  countPodsHoldingTrophies(minGames: number): Promise<TrophyRarity>;
  /**
   * What the whole site holds, over every pod at once. `since` is a date
   * written as YYYY-MM-DD: the recent figures count the games played on it or
   * later. A pod stands on the board from its `rankedPodGames`-th game.
   */
  siteCounts(since: string, rankedPodGames: number): Promise<SiteCounts>;
  /** Raises a trophy's step, or inserts it. Never lowers an earned step. */
  awardStep(input: AwardInput): Promise<{ award: StoredAward; changed: boolean }>;

  listPlayers(podId: string): Promise<StoredPlayer[]>;
  findPlayer(podId: string, playerId: string): Promise<StoredPlayer | null>;
  playerByAccount(podId: string, accountId: string): Promise<StoredPlayer | null>;
  playersClaimedBy(accountId: string): Promise<StoredPlayer[]>;
  /**
   * Saves each roster name's current points. Only the names whose figure
   * changed are written, so working out the same trophies twice writes nothing.
   */
  setPlayerPoints(podId: string, points: ReadonlyMap<string, number>): Promise<void>;
  /**
   * Each account's experience: the points of every roster name it has claimed,
   * added together over every pod, in one grouped query. Accounts with no name
   * are left out.
   */
  accountPoints(accountIds: readonly string[]): Promise<Map<string, number>>;
  /**
   * Each account's record over every pod it has a name in: the games it sat
   * down for and the games it won, added over every pod in one grouped count.
   * Accounts with no name are left out.
   */
  accountRecords(accountIds: readonly string[]): Promise<Map<string, PlayerRecord>>;
  /**
   * How many trophies each of these accounts has earned over every pod, in
   * one grouped count. Accounts with no trophy are left out.
   */
  accountTrophyCounts(accountIds: readonly string[]): Promise<Map<string, number>>;
  addPlayer(podId: string, input: { name: string; commanderCardId: string | null }): Promise<StoredPlayer>;
  updatePlayer(
    podId: string,
    playerId: string,
    input: {
      name?: string;
      commanderCardId?: string | null;
      tagline?: string | null;
      accent?: PodAccent | null;
    },
  ): Promise<StoredPlayer | null>;
  /** True when the player is seated in at least one game of this pod. */
  playerHasGames(podId: string, playerId: string): Promise<boolean>;
  deletePlayer(podId: string, playerId: string): Promise<boolean>;

  /** Every deck kept by the names of this pod's roster, oldest first. */
  listPlayerDecks(podId: string): Promise<StoredDeck[]>;
  /**
   * Adds a deck to a roster name. `DeckConflictError` is thrown when the name
   * already keeps a deck with this commander and nickname.
   */
  addPlayerDeck(input: DeckInput): Promise<StoredDeck>;
  /** Changes a deck's nickname; null leaves it nameless. Null when the pod has no such deck. */
  renamePlayerDeck(podId: string, deckId: string, nickname: string | null, updatedAt: Date): Promise<StoredDeck | null>;
  /** Removes a deck. False when the pod has no such deck. */
  deletePlayerDeck(podId: string, deckId: string): Promise<boolean>;

  /** Every deck the account keeps on its profile, oldest first. */
  listAccountDecks(userId: string): Promise<StoredAccountDeck[]>;
  /**
   * Adds a deck to the account's profile. `DeckConflictError` is thrown when
   * the account already keeps a deck with this commander and nickname.
   */
  addAccountDeck(input: AccountDeckInput): Promise<StoredAccountDeck>;
  /**
   * Changes a deck's nickname and link. `DeckConflictError` is thrown when
   * another of the account's decks already has this commander and nickname.
   * Null when the account has no such deck.
   */
  updateAccountDeck(
    userId: string,
    deckId: string,
    change: AccountDeckChange,
    updatedAt: Date,
  ): Promise<StoredAccountDeck | null>;
  /** Removes a deck from the account's profile. False when the account has no such deck. */
  deleteAccountDeck(userId: string, deckId: string): Promise<boolean>;
  createClaimLink(
    podId: string,
    playerId: string,
    tokenHash: string,
    createdAt: Date,
  ): Promise<StoredPlayer | null>;
  /** Links the name to the account, clears the link token, and joins the pod as a member. */
  claimPlayer(
    podId: string,
    playerId: string,
    accountId: string,
    claimedAt: Date,
  ): Promise<StoredPlayer | null>;
  /** Clears the account link and any personal link, leaving the membership alone. */
  unlinkPlayer(podId: string, playerId: string): Promise<StoredPlayer | null>;

  listGamesInRange(podId: string, from: string, to: string): Promise<StoredGame[]>;
  listGames(podId: string): Promise<StoredGame[]>;
  findGame(podId: string, gameId: string): Promise<StoredGame | null>;
  findGameByIdempotencyKey(podId: string, key: string): Promise<StoredGame | null>;
  /** Saves a game once per idempotency key. `created` is false for a replay. */
  createGame(
    podId: string,
    input: GameInput,
    idempotencyKey: string | null,
  ): Promise<{ game: StoredGame; created: boolean }>;
  replaceGame(podId: string, gameId: string, input: GameInput): Promise<StoredGame | null>;
  deleteGame(podId: string, gameId: string): Promise<boolean>;
  /** The distinct days on which this pod recorded games. Seasons follow from these. */
  playedOnDates(podId: string): Promise<string[]>;
  /**
   * The date of the first game of each name on the pod's roster that has
   * played one, by player id, in one grouped query. Names with no game are
   * left out.
   */
  firstPlayedOnByPlayer(podId: string): Promise<Map<string, string>>;

  commandersByIds(ids: string[]): Promise<CommanderCard[]>;
  saveCommander(card: CommanderCard): Promise<void>;
}

const MANA_COLORS: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

function toCommanderCard(row: {
  cardId: string;
  name: string;
  colorIdentity: string;
  manaCost: string | null;
  typeLine: string | null;
  imageUrl: string | null;
  artUrl: string | null;
  scryfallUri: string | null;
  artist: string | null;
  setCode: string | null;
  setName: string | null;
}): CommanderCard {
  const letters = new Set(row.colorIdentity.split(""));
  return {
    id: row.cardId,
    name: row.name,
    colorIdentity: MANA_COLORS.filter((color) => letters.has(color)),
    manaCost: row.manaCost,
    typeLine: row.typeLine,
    imageUrl: row.imageUrl,
    artUrl: row.artUrl,
    scryfallUri: row.scryfallUri,
    artist: row.artist,
    setCode: row.setCode,
    setName: row.setName,
  };
}

function uniqueViolationConstraint(error: unknown): string | null {
  // Drizzle wraps driver errors, so the Postgres details can sit in the cause chain.
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current === "object" && current !== null && "code" in current) {
      const details = current as { code?: unknown; constraint?: unknown };
      if (details.code === "23505") {
        return typeof details.constraint === "string" ? details.constraint : "";
      }
    }
    current = typeof current === "object" && current !== null ? (current as { cause?: unknown }).cause : undefined;
  }
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return uniqueViolationConstraint(error) !== null;
}

function toStoredGame(
  row: {
    id: string;
    podId: string;
    playedOn: string;
    winnerId: string;
    flavor: string[];
    howWon: string | null;
    notes: string | null;
    oneSidedness: number | null;
    turnCount: number | null;
    bracket: number | null;
    idempotencyKey: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  table: StoredSeat[],
): StoredGame {
  return { ...row, table };
}

function toStoredMember(row: PodMemberRow): StoredMember {
  return {
    podId: row.podId,
    userId: row.userId,
    // The database check allows only the three roles.
    role: row.role as PodRole,
    createdAt: row.createdAt,
  };
}

/** A saved card row as the web app shows it. The colors come back in the order W, U, B, R, G. */
function toPlayerCard(row: AccountCardRow): PlayerCard {
  const letters = new Set(row.colors.split(""));
  return {
    body: row.body,
    hair: row.hair,
    skin: row.skin,
    art: row.art,
    colors: MANA_COLORS.filter((color) => letters.has(color)),
    flavor: row.flavor,
  };
}

function toStoredAccountCard(row: AccountCardRow): StoredAccountCard {
  return {
    userId: row.userId,
    card: toPlayerCard(row),
    updatedAt: row.updatedAt,
  };
}

function toStoredAward(row: TrophyAwardRow): StoredAward {
  return {
    id: row.id,
    podId: row.podId,
    trophyId: row.trophyId,
    owner: row.owner as TrophyOwner,
    playerId: row.playerId,
    ownerKey: row.ownerKey,
    tier: row.tier,
    gameId: row.gameId,
    firstEarnedAt: row.firstEarnedAt,
    earnedAt: row.earnedAt,
    fromArchive: row.fromArchive,
  };
}

/** The Drizzle-backed store. */
export function createStore(db: Database): Store {
  const seatsOf = async (gameId: string): Promise<StoredSeat[]> => {
    const rows = await db
      .select()
      .from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId))
      .orderBy(asc(gamePlayers.position));
    return rows.map((seat) => ({
      playerId: seat.playerId,
      commanderCardId: seat.commanderCardId,
      turnOneSolRing: seat.turnOneSolRing,
      position: seat.position,
    }));
  };

  const hydrateGame = async (row: GameRow): Promise<StoredGame> =>
    toStoredGame(row, await seatsOf(row.id));

  const hydrateGames = async (rows: GameRow[]): Promise<StoredGame[]> => {
    if (rows.length === 0) return [];

    const seatRows = await db
      .select()
      .from(gamePlayers)
      .where(
        inArray(
          gamePlayers.gameId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(gamePlayers.position));

    const seatsByGame = new Map<string, StoredSeat[]>();
    for (const seat of seatRows) {
      const list = seatsByGame.get(seat.gameId) ?? [];
      list.push({
        playerId: seat.playerId,
        commanderCardId: seat.commanderCardId,
        turnOneSolRing: seat.turnOneSolRing,
        position: seat.position,
      });
      seatsByGame.set(seat.gameId, list);
    }

    return rows.map((row) => toStoredGame(row, seatsByGame.get(row.id) ?? []));
  };

  return {
    async podNameTaken(name) {
      const rows = await db
        .select({ id: pods.id })
        .from(pods)
        .where(sql`lower(${pods.name}) = ${normalizePodName(name)}`)
        .limit(1);
      return rows.length > 0;
    },

    async createPod(input) {
      try {
        return await db.transaction(async (tx) => {
          const [pod] = await tx
            .insert(pods)
            .values({
              name: input.name,
              tagline: input.tagline,
              isPrivate: input.isPrivate,
              ownerKeyHash: input.ownerKeyHash,
              inviteKeyHash: input.inviteKeyHash ?? null,
            })
            .returning();
          if (!pod) throw new Error("The pod was not saved.");

          const roster =
            input.players.length === 0
              ? []
              : await tx
                  .insert(players)
                  .values(
                    input.players.map((player, index) => ({
                      podId: pod.id,
                      name: player.name,
                      commanderCardId: player.commanderCardId,
                      isCreator: input.claimedPlayerIndex === index,
                    })),
                  )
                  .returning();

          return { pod, players: roster };
        });
      } catch (error) {
        const constraint = uniqueViolationConstraint(error);
        if (constraint !== null) {
          // New pods only have two unique values: the pod's name and the roster names.
          if (constraint.includes("players")) throw new PlayerNameConflictError();
          throw new PodNameConflictError();
        }
        throw error;
      }
    },

    async findPodByName(name) {
      // The name is unique ignoring case, and so is the lookup: the address
      // works in any casing. The lowercased name is a parameter, never part
      // of the statement.
      const [pod] = await db
        .select()
        .from(pods)
        .where(sql`lower(${pods.name}) = ${normalizePodName(name)}`)
        .limit(1);
      return pod ?? null;
    },

    async findPodsByIds(ids) {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return [];
      return db.select().from(pods).where(inArray(pods.id, unique));
    },

    async listPods() {
      return db.select().from(pods).orderBy(desc(pods.createdAt));
    },

    async searchPods(query) {
      // The backslash is the escape character of LIKE, so it is escaped first.
      const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
      return db
        .select()
        .from(pods)
        .where(ilike(pods.name, pattern))
        .orderBy(desc(pods.createdAt))
        .limit(50);
    },

    async setPodHidden(podId, hidden) {
      const [pod] = await db.update(pods).set({ hiddenFromLeaderboard: hidden }).where(eq(pods.id, podId)).returning();
      return pod ?? null;
    },

    async setInviteKeyHash(podId, inviteKeyHash) {
      const [pod] = await db.update(pods).set({ inviteKeyHash }).where(eq(pods.id, podId)).returning();
      return pod ?? null;
    },

    async setPodDeletion(podId, deletion) {
      const [pod] = await db
        .update(pods)
        .set(
          deletion === null
            ? {
                deletionRequestedAt: null,
                deletionDueAt: null,
                deletionRequestedByUserId: null,
                deletionRequestedByName: null,
              }
            : {
                deletionRequestedAt: deletion.requestedAt,
                deletionDueAt: deletion.dueAt,
                deletionRequestedByUserId: deletion.byUserId,
                deletionRequestedByName: deletion.byName,
              },
        )
        .where(eq(pods.id, podId))
        .returning();
      return pod ?? null;
    },

    async updatePod(podId, input) {
      const changes: {
        name?: string;
        tagline?: string | null;
        isPrivate?: boolean;
        accent?: PodAccent;
        pattern?: PodPattern;
        bannerScene?: BannerScene;
        timeZone?: string;
      } = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.tagline !== undefined) changes.tagline = input.tagline;
      if (input.isPrivate !== undefined) changes.isPrivate = input.isPrivate;
      if (input.accent !== undefined) changes.accent = input.accent;
      if (input.pattern !== undefined) changes.pattern = input.pattern;
      if (input.bannerScene !== undefined) changes.bannerScene = input.bannerScene;
      if (input.timeZone !== undefined) changes.timeZone = input.timeZone;
      if (Object.keys(changes).length === 0) {
        const [existing] = await db.select().from(pods).where(eq(pods.id, podId)).limit(1);
        return existing ?? null;
      }

      try {
        const [pod] = await db.update(pods).set(changes).where(eq(pods.id, podId)).returning();
        return pod ?? null;
      } catch (error) {
        // A new name that another pod already holds, ignoring case: the
        // unique index decides, so two renames racing for one name cannot both succeed.
        const constraint = uniqueViolationConstraint(error);
        if (constraint !== null && constraint.includes("pods_name")) throw new PodNameConflictError();
        throw error;
      }
    },

    async findAccountCard(userId) {
      const [row] = await db.select().from(accountCards).where(eq(accountCards.userId, userId)).limit(1);
      return row ? toStoredAccountCard(row) : null;
    },

    async accountCards(userIds) {
      const unique = [...new Set(userIds)];
      if (unique.length === 0) return new Map();
      const rows = await db
        .select({ userId: accountCards.userId, card: accountCards })
        .from(accountCards)
        .where(inArray(accountCards.userId, unique));
      return new Map(rows.map((row) => [row.userId, toPlayerCard(row.card)]));
    },

    async setAccountCard(userId, card, updatedAt) {
      // A card is saved as a whole, so every part of the row is replaced at once.
      const changed = {
        body: card.body,
        hair: card.hair,
        skin: card.skin,
        art: card.art,
        colors: card.colors.join(""),
        flavor: card.flavor,
        updatedAt,
      };
      const [row] = await db
        .insert(accountCards)
        .values({ userId, ...changed })
        .onConflictDoUpdate({ target: [accountCards.userId], set: changed })
        .returning();
      if (!row) throw new Error("The player card was not saved.");
      return toStoredAccountCard(row);
    },

    async findAccountSettings(userId) {
      const [row] = await db
        .select()
        .from(accountSettings)
        .where(eq(accountSettings.userId, userId))
        .limit(1);
      return row ?? null;
    },

    async setAccountSettings(userId, settings, updatedAt) {
      // The settings are saved as a whole, so every column of the row is replaced at once.
      const changed = {
        profileVisibility: settings.profileVisibility,
        showPods: settings.showPods,
        statsVisibility: settings.statsVisibility,
        updatedAt,
      };
      const [row] = await db
        .insert(accountSettings)
        .values({ userId, ...changed })
        .onConflictDoUpdate({
          target: [accountSettings.userId],
          set: changed,
        })
        .returning();
      if (!row) throw new Error("The settings were not saved.");
      return row;
    },

    async markTrophiesStarted(podId, at) {
      const [started] = await db
        .update(pods)
        .set({ trophiesStartedAt: at })
        .where(and(eq(pods.id, podId), isNull(pods.trophiesStartedAt)))
        .returning();
      if (started) return started;

      const [pod] = await db.select().from(pods).where(eq(pods.id, podId)).limit(1);
      return pod ?? null;
    },

    async findMember(podId, userId) {
      const [row] = await db
        .select()
        .from(podMembers)
        .where(and(eq(podMembers.podId, podId), eq(podMembers.userId, userId)))
        .limit(1);
      return row ? toStoredMember(row) : null;
    },

    async listMembers(podId) {
      const rows = await db
        .select()
        .from(podMembers)
        .where(eq(podMembers.podId, podId))
        .orderBy(desc(podMembers.createdAt), asc(podMembers.userId));
      return rows.map(toStoredMember);
    },

    async membershipsForUser(userId) {
      const rows = await db.select().from(podMembers).where(eq(podMembers.userId, userId));
      return rows.map(toStoredMember);
    },

    async upsertMember(podId, userId, role) {
      const [row] = await db
        .insert(podMembers)
        .values({ podId, userId, role })
        .onConflictDoUpdate({
          target: [podMembers.podId, podMembers.userId],
          set: { role },
        })
        .returning();
      if (!row) throw new Error("The member was not saved.");
      return toStoredMember(row);
    },

    async addMember(podId, userId, role) {
      const [row] = await db
        .insert(podMembers)
        .values({ podId, userId, role })
        .onConflictDoNothing({ target: [podMembers.podId, podMembers.userId] })
        .returning();
      return row ? toStoredMember(row) : null;
    },

    async updateMemberRole(podId, userId, role) {
      const [row] = await db
        .update(podMembers)
        .set({ role })
        .where(and(eq(podMembers.podId, podId), eq(podMembers.userId, userId)))
        .returning();
      return row ? toStoredMember(row) : null;
    },

    async removeMember(podId, userId) {
      const removed = await db
        .delete(podMembers)
        .where(and(eq(podMembers.podId, podId), eq(podMembers.userId, userId)))
        .returning({ userId: podMembers.userId });
      return removed.length > 0;
    },

    async listPlayers(podId) {
      return db
        .select()
        .from(players)
        .where(eq(players.podId, podId))
        .orderBy(asc(players.createdAt), asc(players.name));
    },

    async findPlayer(podId, playerId) {
      const [player] = await db
        .select()
        .from(players)
        .where(and(eq(players.podId, podId), eq(players.id, playerId)))
        .limit(1);
      return player ?? null;
    },

    async addPlayer(podId, input) {
      try {
        const [player] = await db
          .insert(players)
          .values({ podId, name: input.name, commanderCardId: input.commanderCardId })
          .returning();
        if (!player) throw new Error("The player was not saved.");
        return player;
      } catch (error) {
        if (isUniqueViolation(error)) throw new PlayerNameConflictError();
        throw error;
      }
    },

    async updatePlayer(podId, playerId, input) {
      const changes: {
        name?: string;
        commanderCardId?: string | null;
        tagline?: string | null;
        accent?: PodAccent | null;
      } = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.commanderCardId !== undefined) changes.commanderCardId = input.commanderCardId;
      if (input.tagline !== undefined) changes.tagline = input.tagline;
      if (input.accent !== undefined) changes.accent = input.accent;
      if (Object.keys(changes).length === 0) {
        const [existing] = await db
          .select()
          .from(players)
          .where(and(eq(players.podId, podId), eq(players.id, playerId)))
          .limit(1);
        return existing ?? null;
      }

      try {
        const [player] = await db
          .update(players)
          .set(changes)
          .where(and(eq(players.podId, podId), eq(players.id, playerId)))
          .returning();
        return player ?? null;
      } catch (error) {
        if (isUniqueViolation(error)) throw new PlayerNameConflictError();
        throw error;
      }
    },

    async playerHasGames(podId, playerId) {
      const rows = await db
        .select({ gameId: gamePlayers.gameId })
        .from(gamePlayers)
        .innerJoin(games, eq(games.id, gamePlayers.gameId))
        .where(and(eq(games.podId, podId), eq(gamePlayers.playerId, playerId)))
        .limit(1);
      return rows.length > 0;
    },

    async deletePlayer(podId, playerId) {
      const removed = await db
        .delete(players)
        .where(and(eq(players.podId, podId), eq(players.id, playerId)))
        .returning({ id: players.id });
      return removed.length > 0;
    },

    async listPlayerDecks(podId) {
      // The decks are read through the roster, so a deck only ever belongs to one pod's name.
      const rows = await db
        .select({ deck: playerDecks })
        .from(playerDecks)
        .innerJoin(players, eq(players.id, playerDecks.playerId))
        .where(eq(players.podId, podId))
        .orderBy(asc(playerDecks.createdAt), asc(playerDecks.id));
      return rows.map((row) => row.deck);
    },

    async addPlayerDeck(input) {
      try {
        const [deck] = await db
          .insert(playerDecks)
          .values({ playerId: input.playerId, commanderCardId: input.commanderCardId, nickname: input.nickname })
          .returning();
        if (!deck) throw new Error("The deck was not saved.");
        return deck;
      } catch (error) {
        if (isUniqueViolation(error)) throw new DeckConflictError();
        throw error;
      }
    },

    async renamePlayerDeck(podId, deckId, nickname, updatedAt) {
      try {
        const [deck] = await db
          .update(playerDecks)
          .set({ nickname, updatedAt })
          .where(
            and(
              eq(playerDecks.id, deckId),
              inArray(
                playerDecks.playerId,
                db.select({ id: players.id }).from(players).where(eq(players.podId, podId)),
              ),
            ),
          )
          .returning();
        return deck ?? null;
      } catch (error) {
        if (isUniqueViolation(error)) throw new DeckConflictError();
        throw error;
      }
    },

    async deletePlayerDeck(podId, deckId) {
      const removed = await db
        .delete(playerDecks)
        .where(
          and(
            eq(playerDecks.id, deckId),
            inArray(
              playerDecks.playerId,
              db.select({ id: players.id }).from(players).where(eq(players.podId, podId)),
            ),
          ),
        )
        .returning({ id: playerDecks.id });
      return removed.length > 0;
    },

    async listAccountDecks(userId) {
      return db
        .select()
        .from(accountDecks)
        .where(eq(accountDecks.userId, userId))
        .orderBy(asc(accountDecks.createdAt), asc(accountDecks.id));
    },

    async addAccountDeck(input) {
      try {
        const [deck] = await db
          .insert(accountDecks)
          .values({
            userId: input.userId,
            commanderCardId: input.commanderCardId,
            nickname: input.nickname,
            link: input.link,
          })
          .returning();
        if (!deck) throw new Error("The deck was not saved.");
        return deck;
      } catch (error) {
        if (isUniqueViolation(error)) throw new DeckConflictError();
        throw error;
      }
    },

    async updateAccountDeck(userId, deckId, change, updatedAt) {
      try {
        const [deck] = await db
          .update(accountDecks)
          .set({ nickname: change.nickname, link: change.link, updatedAt })
          .where(and(eq(accountDecks.id, deckId), eq(accountDecks.userId, userId)))
          .returning();
        return deck ?? null;
      } catch (error) {
        if (isUniqueViolation(error)) throw new DeckConflictError();
        throw error;
      }
    },

    async deleteAccountDeck(userId, deckId) {
      const removed = await db
        .delete(accountDecks)
        .where(and(eq(accountDecks.id, deckId), eq(accountDecks.userId, userId)))
        .returning({ id: accountDecks.id });
      return removed.length > 0;
    },

    async playerByAccount(podId, accountId) {
      const [row] = await db
        .select()
        .from(players)
        .where(and(eq(players.podId, podId), eq(players.accountId, accountId)))
        .limit(1);
      return row ?? null;
    },

    async playersClaimedBy(accountId) {
      return db
        .select()
        .from(players)
        .where(eq(players.accountId, accountId))
        .orderBy(asc(players.createdAt));
    },

    async setPlayerPoints(podId, points) {
      for (const [playerId, value] of points) {
        // A name whose figure already matches needs no write at all.
        await db
          .update(players)
          .set({ points: value })
          .where(
            and(eq(players.podId, podId), eq(players.id, playerId), ne(players.points, value)),
          );
      }
    },

    async accountPoints(accountIds) {
      const unique = [...new Set(accountIds)];
      if (unique.length === 0) return new Map();

      const rows = await db
        .select({ accountId: players.accountId, points: sql<string>`sum(${players.points})` })
        .from(players)
        .where(inArray(players.accountId, unique))
        .groupBy(players.accountId);

      const totals = new Map<string, number>();
      for (const row of rows) {
        if (row.accountId === null) continue;
        totals.set(row.accountId, Number(row.points));
      }
      return totals;
    },

    async accountRecords(accountIds) {
      const unique = [...new Set(accountIds)];
      if (unique.length === 0) return new Map();

      // One row per seat, joined to the game it belongs to: a seat counts as a win when its player is that game's winner.
      const rows = await db
        .select({
          accountId: players.accountId,
          games: sql<string>`count(*)`,
          wins: sql<string>`count(*) filter (where ${games.winnerId} = ${players.id})`,
        })
        .from(gamePlayers)
        .innerJoin(players, eq(players.id, gamePlayers.playerId))
        .innerJoin(games, eq(games.id, gamePlayers.gameId))
        .where(inArray(players.accountId, unique))
        .groupBy(players.accountId);

      const records = new Map<string, PlayerRecord>();
      for (const row of rows) {
        if (row.accountId === null) continue;
        const games = Number(row.games);
        const wins = Number(row.wins);
        records.set(row.accountId, { games, wins, rate: games === 0 ? 0 : wins / games });
      }
      return records;
    },

    async accountTrophyCounts(accountIds) {
      const unique = [...new Set(accountIds)];
      if (unique.length === 0) return new Map();

      const rows = await db
        .select({ accountId: players.accountId, trophies: sql<string>`count(*)` })
        .from(trophyAwards)
        .innerJoin(players, eq(players.id, trophyAwards.playerId))
        .where(inArray(players.accountId, unique))
        .groupBy(players.accountId);

      const counts = new Map<string, number>();
      for (const row of rows) {
        if (row.accountId === null) continue;
        counts.set(row.accountId, Number(row.trophies));
      }
      return counts;
    },

    async createClaimLink(podId, playerId, tokenHash, createdAt) {
      const [row] = await db
        .update(players)
        .set({ claimTokenHash: tokenHash, claimTokenCreatedAt: createdAt })
        .where(and(eq(players.podId, podId), eq(players.id, playerId)))
        .returning();
      return row ?? null;
    },

    async claimPlayer(podId, playerId, accountId, claimedAt) {
      return db.transaction(async (tx) => {
        const [row] = await tx
          .update(players)
          .set({
            accountId,
            claimedAt,
            claimTokenHash: null,
            claimTokenCreatedAt: null,
          })
          .where(and(eq(players.podId, podId), eq(players.id, playerId)))
          .returning();
        if (!row) return null;

        // Claiming a name also joins the pod, without changing an existing role. The creator's own name is the exception: whoever claims it made the pod, so they are an owner, whatever role they held.
        await tx
          .insert(podMembers)
          .values({ podId, userId: accountId, role: row.isCreator ? "owner" : "member" })
          .onConflictDoUpdate({
            target: [podMembers.podId, podMembers.userId],
            set: row.isCreator ? { role: "owner" } : { role: sql.raw(`${podMembers.role.name}`) },
          });

        return row;
      });
    },

    async unlinkPlayer(podId, playerId) {
      const [row] = await db
        .update(players)
        .set({
          accountId: null,
          claimedAt: null,
          claimTokenHash: null,
          claimTokenCreatedAt: null,
        })
        .where(and(eq(players.podId, podId), eq(players.id, playerId)))
        .returning();
      return row ?? null;
    },

    async listAwards(podId) {
      const rows = await db.select().from(trophyAwards).where(eq(trophyAwards.podId, podId));
      return rows.map(toStoredAward);
    },

    async countPodsHoldingTrophies(minGames) {
      // The pods the leaderboard ranks: those with enough recorded games and not hidden by the administrator.
      const [ranked, hidden] = await Promise.all([
        db
          .select({ podId: games.podId })
          .from(games)
          .groupBy(games.podId)
          .having(sql`count(*) >= ${minGames}`),
        db.select({ id: pods.id }).from(pods).where(eq(pods.hiddenFromLeaderboard, true)),
      ]);
      const hiddenIds = new Set(hidden.map((row) => row.id));
      const shown = ranked.filter((row) => !hiddenIds.has(row.podId));

      const podsByTrophy: Record<string, number> = {};
      for (const trophy of BUILT_TROPHIES) podsByTrophy[trophy.id] = 0;
      if (shown.length === 0) return { rankedPods: 0, podsByTrophy };

      const rows = await db
        .select({
          trophyId: trophyAwards.trophyId,
          pods: sql<string>`count(distinct ${trophyAwards.podId})`,
        })
        .from(trophyAwards)
        .where(
          inArray(
            trophyAwards.podId,
            shown.map((row) => row.podId),
          ),
        )
        .groupBy(trophyAwards.trophyId);

      for (const row of rows) {
        if (!(row.trophyId in podsByTrophy)) continue;
        podsByTrophy[row.trophyId] = Number(row.pods);
      }

      return { rankedPods: shown.length, podsByTrophy };
    },

    async siteCounts(since, rankedPodGames) {
      // A person is the account behind a claimed name, or the name itself while nobody has claimed it. An account
      // id is text and a name's id is not, so the two are brought to one type before they are joined.
      const person = sql`coalesce(${players.accountId}, cast(${players.id} as text))`;
      const [podFigures, nameFigures, gameFigures, recentGames, recentPeople, ranked, hiddenRows] = await Promise.all([
        db
          .select({
            all: sql<string>`count(*)`,
            private: sql<string>`count(*) filter (where ${pods.isPrivate})`,
            hidden: sql<string>`count(*) filter (where ${pods.hiddenFromLeaderboard})`,
          })
          .from(pods),
        db
          .select({
            players: sql<string>`count(*)`,
            people: sql<string>`count(distinct ${person})`,
          })
          .from(players),
        db.select({ games: sql<string>`count(*)` }).from(games),
        db.select({ games: sql<string>`count(*)` }).from(games).where(gte(games.playedOn, since)),
        db
          .select({ people: sql<string>`count(distinct ${person})` })
          .from(gamePlayers)
          .innerJoin(players, eq(players.id, gamePlayers.playerId))
          .innerJoin(games, eq(games.id, gamePlayers.gameId))
          .where(gte(games.playedOn, since)),
        // The pods the board ranks: those with enough recorded games. A hidden pod is left out there too.
        db
          .select({ podId: games.podId })
          .from(games)
          .groupBy(games.podId)
          .having(sql`count(*) >= ${rankedPodGames}`),
        db.select({ id: pods.id }).from(pods).where(eq(pods.hiddenFromLeaderboard, true)),
      ]);
      const hiddenIds = new Set(hiddenRows.map((row) => row.id));

      return {
        pods: {
          all: Number(podFigures[0]?.all ?? 0),
          onBoard: ranked.filter((row) => !hiddenIds.has(row.podId)).length,
          private: Number(podFigures[0]?.private ?? 0),
          hidden: Number(podFigures[0]?.hidden ?? 0),
        },
        players: Number(nameFigures[0]?.players ?? 0),
        people: Number(nameFigures[0]?.people ?? 0),
        games: Number(gameFigures[0]?.games ?? 0),
        recent: {
          games: Number(recentGames[0]?.games ?? 0),
          people: Number(recentPeople[0]?.people ?? 0),
        },
      };
    },

    async awardsForGames(podId, gameIds) {
      const unique = [...new Set(gameIds)];
      if (unique.length === 0) return [];
      const rows = await db
        .select()
        .from(trophyAwards)
        .where(and(eq(trophyAwards.podId, podId), inArray(trophyAwards.gameId, unique)));
      return rows.map(toStoredAward);
    },

    async awardStep(input) {
      const [inserted] = await db
        .insert(trophyAwards)
        .values({
          podId: input.podId,
          trophyId: input.trophyId,
          owner: input.owner,
          playerId: input.playerId,
          ownerKey: input.ownerKey,
          tier: input.tier,
          gameId: input.gameId,
          firstEarnedAt: input.firstEarnedAt ?? input.earnedAt,
          earnedAt: input.earnedAt,
          fromArchive: input.fromArchive,
        })
        .onConflictDoNothing({
          target: [trophyAwards.podId, trophyAwards.trophyId, trophyAwards.ownerKey],
        })
        .returning();

      if (inserted) return { award: toStoredAward(inserted), changed: true };

      // Never lower an awarded step, even when two saves race.
      const [updated] = await db
        .update(trophyAwards)
        .set({
          tier: input.tier,
          gameId: input.gameId,
          earnedAt: input.earnedAt,
          fromArchive: input.fromArchive,
        })
        .where(
          and(
            eq(trophyAwards.podId, input.podId),
            eq(trophyAwards.trophyId, input.trophyId),
            eq(trophyAwards.ownerKey, input.ownerKey),
            lt(trophyAwards.tier, input.tier),
          ),
        )
        .returning();

      if (updated) return { award: toStoredAward(updated), changed: true };

      const [existing] = await db
        .select()
        .from(trophyAwards)
        .where(
          and(
            eq(trophyAwards.podId, input.podId),
            eq(trophyAwards.trophyId, input.trophyId),
            eq(trophyAwards.ownerKey, input.ownerKey),
          ),
        )
        .limit(1);
      if (!existing) throw new Error("The trophy award was not saved.");
      return { award: toStoredAward(existing), changed: false };
    },

    async listGamesInRange(podId, from, to) {
      const rows = await db
        .select()
        .from(games)
        .where(and(eq(games.podId, podId), gte(games.playedOn, from), lte(games.playedOn, to)))
        .orderBy(desc(games.createdAt), asc(games.id));
      return hydrateGames(rows);
    },

    async listGames(podId) {
      const rows = await db
        .select()
        .from(games)
        .where(eq(games.podId, podId))
        .orderBy(desc(games.createdAt), asc(games.id));
      return hydrateGames(rows);
    },

    async findGame(podId, gameId) {
      const [row] = await db
        .select()
        .from(games)
        .where(and(eq(games.podId, podId), eq(games.id, gameId)))
        .limit(1);
      return row ? hydrateGame(row) : null;
    },

    async findGameByIdempotencyKey(podId, key) {
      const [row] = await db
        .select()
        .from(games)
        .where(and(eq(games.podId, podId), eq(games.idempotencyKey, key)))
        .limit(1);
      return row ? hydrateGame(row) : null;
    },

    async createGame(podId, input, idempotencyKey) {
      try {
        return await db.transaction(async (tx) => {
          const [row] = await tx
            .insert(games)
            .values({
              podId,
              playedOn: input.playedOn,
              winnerId: input.winnerId,
              // The tag list is legacy: every new save stores it empty.
              flavor: [],
              howWon: input.howWon,
              notes: input.notes,
              oneSidedness: input.oneSidedness,
              turnCount: input.turnCount,
              bracket: input.bracket,
              idempotencyKey,
            })
            .returning();
          if (!row) throw new Error("The game was not saved.");

          await tx.insert(gamePlayers).values(
            input.table.map((seat) => ({
              gameId: row.id,
              playerId: seat.playerId,
              commanderCardId: seat.commanderCardId,
              turnOneSolRing: seat.turnOneSolRing,
              position: seat.position,
            })),
          );

          return { game: toStoredGame(row, input.table), created: true };
        });
      } catch (error) {
        // A simultaneous retry lost the race for the unique key: return the winner.
        const constraint = uniqueViolationConstraint(error);
        if (idempotencyKey !== null && constraint !== null && constraint.includes("idempotency")) {
          const [row] = await db
            .select()
            .from(games)
            .where(and(eq(games.podId, podId), eq(games.idempotencyKey, idempotencyKey)))
            .limit(1);
          if (row) return { game: await hydrateGame(row), created: false };
        }
        throw error;
      }
    },

    async replaceGame(podId, gameId, input) {
      return db.transaction(async (tx) => {
        const [row] = await tx
          .update(games)
          .set({
            playedOn: input.playedOn,
            winnerId: input.winnerId,
            // The tag list is legacy: every new save stores it empty.
            flavor: [],
            howWon: input.howWon,
            notes: input.notes,
            oneSidedness: input.oneSidedness,
            turnCount: input.turnCount,
            bracket: input.bracket,
            updatedAt: new Date(),
          })
          .where(and(eq(games.podId, podId), eq(games.id, gameId)))
          .returning();
        if (!row) return null;

        await tx.delete(gamePlayers).where(eq(gamePlayers.gameId, gameId));
        await tx.insert(gamePlayers).values(
          input.table.map((seat) => ({
            gameId,
            playerId: seat.playerId,
            commanderCardId: seat.commanderCardId,
            turnOneSolRing: seat.turnOneSolRing,
            position: seat.position,
          })),
        );

        return toStoredGame(row, input.table);
      });
    },

    async deleteGame(podId, gameId) {
      const removed = await db
        .delete(games)
        .where(and(eq(games.podId, podId), eq(games.id, gameId)))
        .returning({ id: games.id });
      return removed.length > 0;
    },

    async playedOnDates(podId) {
      const rows = await db
        .selectDistinct({ playedOn: games.playedOn })
        .from(games)
        .where(eq(games.podId, podId));
      return rows.map((row) => row.playedOn);
    },

    async firstPlayedOnByPlayer(podId) {
      // One row per seat, joined to its game: the earliest date of each name is its first game.
      const rows = await db
        .select({ playerId: gamePlayers.playerId, first: sql<string>`min(${games.playedOn})` })
        .from(gamePlayers)
        .innerJoin(games, eq(games.id, gamePlayers.gameId))
        .where(eq(games.podId, podId))
        .groupBy(gamePlayers.playerId);
      return new Map(rows.map((row) => [row.playerId, row.first]));
    },

    async commandersByIds(ids) {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return [];
      const rows = await db.select().from(commanders).where(inArray(commanders.cardId, unique));
      return rows.map(toCommanderCard);
    },

    async saveCommander(card) {
      const values = {
        cardId: card.id,
        name: card.name,
        colorIdentity: card.colorIdentity.join(""),
        manaCost: card.manaCost,
        typeLine: card.typeLine,
        imageUrl: card.imageUrl,
        artUrl: card.artUrl,
        scryfallUri: card.scryfallUri,
        artist: card.artist,
        setCode: card.setCode,
        setName: card.setName,
        fetchedAt: new Date(),
      };
      await db
        .insert(commanders)
        .values(values)
        .onConflictDoUpdate({ target: commanders.cardId, set: values });
    },
  };
}
