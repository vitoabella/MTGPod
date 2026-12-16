/**
 * The database tables the API owns. The sign-in tables (user, session, ...)
 * belong to Better Auth and are managed separately, so they are deliberately
 * absent here.
 *
 * Seasons are not stored: a game's season follows from its `played_on` date
 * (see shared/season.ts).
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type { BannerCharacter, BannerScene, PodAccent, PodPattern } from "../shared/api";

export const pods = pgTable("pods", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline"),
  isPrivate: boolean("is_private").notNull().default(false),
  /** The pod page's accent, one of POD_ACCENTS. */
  accent: text("accent").$type<PodAccent>().notNull().default("gold"),
  /** The pod page's background, one of POD_PATTERNS. */
  pattern: text("pattern").$type<PodPattern>().notNull().default("grid"),
  /** SHA-256 hex of the owner key. The key itself is never stored. */
  ownerKeyHash: text("owner_key_hash").notNull(),
  /** Trophy ids the owner switched off. */
  disabledTrophies: text("disabled_trophies")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  /** When trophies first began counting for this pod. Null until they are worked out. */
  trophiesStartedAt: timestamp("trophies_started_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check(
    "pods_accent_valid",
    sql`${table.accent} in ('gold', 'white', 'blue', 'black', 'red', 'green')`,
  ),
  check(
    "pods_pattern_valid",
    sql`${table.pattern} in ('grid', 'scanlines', 'stars', 'plain')`,
  ),
]);

export const players = pgTable(
  "players",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    podId: uuid("pod_id")
      .notNull()
      .references(() => pods.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** A line the player chose for their page. */
    tagline: text("tagline"),
    /** The accent of the player's page, or null for the pod's accent. */
    accent: text("accent").$type<PodAccent>(),
    /** The commander the player usually plays, as a Scryfall card id. */
    commanderCardId: text("commander_card_id"),
    /** The scene of the player's banner, or null to follow the lead commander's colors. */
    bannerScene: text("banner_scene").$type<BannerScene>(),
    /** The player's character in the banner, or null for the blank slate. */
    bannerCharacter: text("banner_character").$type<BannerCharacter>(),
    /**
     * The commanders shown in the player's banner and at the top of their page,
     * as Scryfall card ids in the player's order. At most
     * LIMITS.showcaseCommanders of them.
     */
    showcaseCommanderCardIds: text("showcase_commander_card_ids")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** The account that claimed this name, if any. */
    accountId: text("account_id"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    /** SHA-256 hex of the personal link token; cleared when the name is claimed. */
    claimTokenHash: text("claim_token_hash"),
    claimTokenCreatedAt: timestamp("claim_token_created_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A player's name is unique within a pod, ignoring case.
    uniqueIndex("players_pod_name_unique").on(table.podId, sql`lower(${table.name})`),
    index("players_account_id_idx").on(table.accountId),
    check(
      "players_tagline_length",
      sql`${table.tagline} is null or char_length(${table.tagline}) <= 120`,
    ),
    check(
      "players_accent_valid",
      sql`${table.accent} is null or ${table.accent} in ('gold', 'white', 'blue', 'black', 'red', 'green')`,
    ),
    check(
      "players_banner_scene_valid",
      sql`${table.bannerScene} is null or ${table.bannerScene} in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city')`,
    ),
    check(
      "players_banner_character_valid",
      sql`${table.bannerCharacter} is null or ${table.bannerCharacter} in ('planeswalker', 'wizard', 'knight', 'goblin', 'elf', 'vampire', 'zombie', 'rogue')`,
    ),
    // LIMITS.showcaseCommanders, which is 3.
    check(
      "players_showcase_commanders_max",
      sql`cardinality(${table.showcaseCommanderCardIds}) <= 3`,
    ),
  ],
);

/** Accounts that are members of a pod, and what they may do there. */
export const podMembers = pgTable(
  "pod_members",
  {
    podId: uuid("pod_id")
      .notNull()
      .references(() => pods.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.podId, table.userId], name: "pod_members_pkey" }),
    index("pod_members_user_id_idx").on(table.userId),
    check("pod_members_role_valid", sql`${table.role} in ('owner', 'recorder', 'member')`),
  ],
);

/** A local cache of the Scryfall cards used as commanders. */
export const commanders = pgTable("commanders", {
  cardId: text("card_id").primaryKey(),
  name: text("name").notNull(),
  /** The letters WUBRG that make up the color identity, in that order. */
  colorIdentity: text("color_identity").notNull(),
  manaCost: text("mana_cost"),
  typeLine: text("type_line"),
  /** Scryfall's "small" image of the whole card. */
  imageUrl: text("image_url"),
  /** The address of the card's page on scryfall.com, as Scryfall gives it. */
  scryfallUri: text("scryfall_uri"),
  artist: text("artist"),
  /** The set code of the printing the image comes from, for example "2x2". */
  setCode: text("set_code"),
  /** The set name of that printing, for example "Double Masters 2022". */
  setName: text("set_name"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    podId: uuid("pod_id")
      .notNull()
      .references(() => pods.id, { onDelete: "cascade" }),
    playedOn: date("played_on", { mode: "string" }).notNull(),
    winnerId: uuid("winner_id")
      .notNull()
      .references(() => players.id),
    flavor: text("flavor")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    howWon: text("how_won"),
    notes: text("notes"),
    oneSidedness: integer("one_sidedness"),
    /** The turn the game ended on. Null for games recorded before it was asked. */
    turnCount: integer("turn_count"),
    /**
     * The bracket the table played at, 1.0 to 5.0 in tenths. Null for games
     * recorded without one: the question is optional, and only the number is
     * stored.
     */
    bracket: numeric("bracket", { precision: 2, scale: 1, mode: "number" }),
    /** Set when the save request carried an idempotency key. Never shown in responses. */
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Serves the season pages, which read a pod's games by date.
    index("games_pod_played_on_idx").on(table.podId, table.playedOn),
    // A retried save with the same key must not record a second game.
    uniqueIndex("games_pod_idempotency_key_unique").on(table.podId, table.idempotencyKey),
    check(
      "games_one_sidedness_range",
      sql`${table.oneSidedness} is null or (${table.oneSidedness} between 1 and 5)`,
    ),
    check(
      "games_turn_count_range",
      sql`${table.turnCount} is null or (${table.turnCount} between 1 and 99)`,
    ),
    // LIMITS.bracketMin (1) and LIMITS.bracketMax (5). The column's one decimal keeps every value to tenths.
    check(
      "games_bracket_range",
      sql`${table.bracket} is null or (${table.bracket} between 1 and 5)`,
    ),
  ],
);

export const gamePlayers = pgTable(
  "game_players",
  {
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id),
    /** The commander this player used in this game, as a Scryfall card id. */
    commanderCardId: text("commander_card_id"),
    /** Seat order at the table, zero-based. */
    position: integer("position").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.playerId], name: "game_players_pkey" }),
    index("game_players_player_id_idx").on(table.playerId),
  ],
);

/** Trophy steps earned by a pod or one of its players. One row per trophy and owner. */
export const trophyAwards = pgTable(
  "trophy_awards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    podId: uuid("pod_id")
      .notNull()
      .references(() => pods.id, { onDelete: "cascade" }),
    trophyId: text("trophy_id").notNull(),
    /** "pod" or "player". */
    owner: text("owner").notNull(),
    /** The player who earned it, null for a pod trophy. */
    playerId: uuid("player_id"),
    /** "pod" or "player:<id>"; the unique key of the owner within the pod. */
    ownerKey: text("owner_key").notNull(),
    /** The highest step earned, counting the lowest step as 0. */
    tier: integer("tier").notNull(),
    /** The game that completed the step. Kept if the game is deleted. */
    gameId: uuid("game_id").references(() => games.id, { onDelete: "set null" }),
    firstEarnedAt: timestamp("first_earned_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the step was last raised. */
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull().defaultNow(),
    fromArchive: boolean("from_archive").notNull().default(false),
  },
  (table) => [
    uniqueIndex("trophy_awards_pod_trophy_owner_unique").on(
      table.podId,
      table.trophyId,
      table.ownerKey,
    ),
    index("trophy_awards_pod_id_idx").on(table.podId),
    check("trophy_awards_owner_valid", sql`${table.owner} in ('pod', 'player')`),
  ],
);

export type PodRow = typeof pods.$inferSelect;
export type PlayerRow = typeof players.$inferSelect;
export type CommanderRow = typeof commanders.$inferSelect;
export type GameRow = typeof games.$inferSelect;
export type GamePlayerRow = typeof gamePlayers.$inferSelect;
export type PodMemberRow = typeof podMembers.$inferSelect;
export type TrophyAwardRow = typeof trophyAwards.$inferSelect;
