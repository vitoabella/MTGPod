import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";

import type { CommanderCard, FlavorTag, ManaColor } from "../shared/api";
import type { Database } from "./db";
import { commanders, gamePlayers, games, players, pods, type GameRow } from "./schema";

export type StoredPod = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  ownerKeyHash: string;
  createdAt: Date;
};

export type StoredPlayer = {
  id: string;
  podId: string;
  name: string;
  commanderCardId: string | null;
  createdAt: Date;
};

export type StoredSeat = {
  playerId: string;
  commanderCardId: string | null;
  /** Seat order at the table, zero-based. */
  position: number;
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
  flavor: FlavorTag[];
  howWon: string | null;
  notes: string | null;
  oneSidedness: number | null;
  table: StoredSeat[];
};

/** A roster name is already taken in this pod. */
export class PlayerNameConflictError extends Error {
  constructor() {
    super("A player with that name is already on the roster.");
    this.name = "PlayerNameConflictError";
  }
}

/** Another pod already uses this slug. */
export class SlugConflictError extends Error {
  constructor() {
    super("That pod address is already taken.");
    this.name = "SlugConflictError";
  }
}

/**
 * Everything the routes need from storage. The Drizzle implementation lives in
 * this file; tests use the in-memory one in store-memory.ts.
 */
export interface Store {
  slugTaken(slug: string): Promise<boolean>;
  createPod(input: {
    slug: string;
    name: string;
    tagline: string | null;
    isPrivate: boolean;
    ownerKeyHash: string;
    players: { name: string; commanderCardId: string | null }[];
  }): Promise<{ pod: StoredPod; players: StoredPlayer[] }>;

  findPodBySlug(slug: string): Promise<StoredPod | null>;
  updatePod(
    podId: string,
    changes: { name?: string; tagline?: string | null; isPrivate?: boolean },
  ): Promise<StoredPod | null>;

  listPlayers(podId: string): Promise<StoredPlayer[]>;
  findPlayer(podId: string, playerId: string): Promise<StoredPlayer | null>;
  addPlayer(podId: string, input: { name: string; commanderCardId: string | null }): Promise<StoredPlayer>;
  updatePlayer(
    podId: string,
    playerId: string,
    input: { name?: string; commanderCardId?: string | null },
  ): Promise<StoredPlayer | null>;
  /** True when the player is seated in at least one game of this pod. */
  playerHasGames(podId: string, playerId: string): Promise<boolean>;
  deletePlayer(podId: string, playerId: string): Promise<boolean>;

  listGamesInRange(podId: string, from: string, to: string): Promise<StoredGame[]>;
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
  artist: string | null;
}): CommanderCard {
  const letters = new Set(row.colorIdentity.split(""));
  return {
    id: row.cardId,
    name: row.name,
    colorIdentity: MANA_COLORS.filter((color) => letters.has(color)),
    manaCost: row.manaCost,
    typeLine: row.typeLine,
    imageUrl: row.imageUrl,
    artist: row.artist,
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
    idempotencyKey: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  table: StoredSeat[],
): StoredGame {
  return { ...row, table };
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
      position: seat.position,
    }));
  };

  const hydrateGame = async (row: GameRow): Promise<StoredGame> =>
    toStoredGame(row, await seatsOf(row.id));

  return {
    async slugTaken(slug) {
      const rows = await db.select({ id: pods.id }).from(pods).where(eq(pods.slug, slug)).limit(1);
      return rows.length > 0;
    },

    async createPod(input) {
      try {
        return await db.transaction(async (tx) => {
          const [pod] = await tx
            .insert(pods)
            .values({
              slug: input.slug,
              name: input.name,
              tagline: input.tagline,
              isPrivate: input.isPrivate,
              ownerKeyHash: input.ownerKeyHash,
            })
            .returning();
          if (!pod) throw new Error("The pod was not saved.");

          const roster =
            input.players.length === 0
              ? []
              : await tx
                  .insert(players)
                  .values(
                    input.players.map((player) => ({
                      podId: pod.id,
                      name: player.name,
                      commanderCardId: player.commanderCardId,
                    })),
                  )
                  .returning();

          return { pod, players: roster };
        });
      } catch (error) {
        const constraint = uniqueViolationConstraint(error);
        if (constraint !== null) {
          // New pods only have two unique values: the slug and the roster names.
          if (constraint.includes("players")) throw new PlayerNameConflictError();
          throw new SlugConflictError();
        }
        throw error;
      }
    },

    async findPodBySlug(slug) {
      const [pod] = await db.select().from(pods).where(eq(pods.slug, slug)).limit(1);
      return pod ?? null;
    },

    async updatePod(podId, input) {
      const changes: { name?: string; tagline?: string | null; isPrivate?: boolean } = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.tagline !== undefined) changes.tagline = input.tagline;
      if (input.isPrivate !== undefined) changes.isPrivate = input.isPrivate;
      if (Object.keys(changes).length === 0) {
        const [existing] = await db.select().from(pods).where(eq(pods.id, podId)).limit(1);
        return existing ?? null;
      }

      const [pod] = await db.update(pods).set(changes).where(eq(pods.id, podId)).returning();
      return pod ?? null;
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
      const changes: { name?: string; commanderCardId?: string | null } = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.commanderCardId !== undefined) changes.commanderCardId = input.commanderCardId;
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

    async listGamesInRange(podId, from, to) {
      const rows = await db
        .select()
        .from(games)
        .where(and(eq(games.podId, podId), gte(games.playedOn, from), lte(games.playedOn, to)))
        .orderBy(desc(games.createdAt), asc(games.id));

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
        list.push({ playerId: seat.playerId, commanderCardId: seat.commanderCardId, position: seat.position });
        seatsByGame.set(seat.gameId, list);
      }

      return rows.map((row) => toStoredGame(row, seatsByGame.get(row.id) ?? []));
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
              flavor: input.flavor,
              howWon: input.howWon,
              notes: input.notes,
              oneSidedness: input.oneSidedness,
              idempotencyKey,
            })
            .returning();
          if (!row) throw new Error("The game was not saved.");

          await tx.insert(gamePlayers).values(
            input.table.map((seat) => ({
              gameId: row.id,
              playerId: seat.playerId,
              commanderCardId: seat.commanderCardId,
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
            flavor: input.flavor,
            howWon: input.howWon,
            notes: input.notes,
            oneSidedness: input.oneSidedness,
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
        artist: card.artist,
        fetchedAt: new Date(),
      };
      await db
        .insert(commanders)
        .values(values)
        .onConflictDoUpdate({ target: commanders.cardId, set: values });
    },
  };
}
