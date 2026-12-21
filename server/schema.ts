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
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import type {
  BannerScene,
  CardArt,
  CardBody,
  CardHair,
  CardSkin,
  PodAccent,
  PodPattern,
  ProfileVisibility,
  StatsVisibility,
} from "../shared/api";
import { LIMITS } from "../shared/api";
import { POD_DISPLAY_NAME_MAX, POD_HASHTAG_MAX } from "../shared/pod-name";
import type { SiteSwitches } from "../shared/site";
import { PICTURE_ICON_SLOTS, PICTURE_MAX_BYTES, PICTURE_MAX_SIDE } from "../shared/site";

/**
 * A column that keeps an uploaded file's bytes. The installed database
 * library has no binary column of its own, so the type is declared here once
 * for every table that keeps a file.
 */
const fileBytes = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (value) => Buffer.from(value),
  fromDriver: (value) => new Uint8Array(value),
});

/**
 * A pod's name as the table accepts it: the display half, a `#` and the
 * hashtag half, each of letters, digits, hyphens or underscores. The two
 * lengths are those of shared/pod-name.ts, written into the rule itself: a
 * rule is part of the table, not a value sent to it.
 */
const POD_NAME_PATTERN = sql.raw(
  `'^[A-Za-z0-9_-]{1,${POD_DISPLAY_NAME_MAX}}#[A-Za-z0-9_-]{1,${POD_HASHTAG_MAX}}$'`,
);

export const pods = pgTable(
  "pods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /**
     * The pod's name, `DisplayName#HashtagName` such as `Vitos_Pod#Best`, in
     * the casing its owner typed. It is also the pod's address. A name is
     * unique over the site ignoring case, so two pods can never share one,
     * even when two creations arrive together (shared/pod-name.ts).
     */
    name: text("name").notNull(),
    tagline: text("tagline"),
    isPrivate: boolean("is_private").notNull().default(false),
    /** The pod page's accent, one of POD_ACCENTS. */
    accent: text("accent").$type<PodAccent>().notNull().default("gold"),
    /** The pod page's background, one of POD_PATTERNS. */
    pattern: text("pattern").$type<PodPattern>().notNull().default("grid"),
    /** The scene the pod's banner is set in, one of BANNER_SCENES. Blind Eternities until a member picks another. */
    bannerScene: text("banner_scene").$type<BannerScene>().notNull().default("void"),
    /**
     * The pod's locality: the IANA time zone its trophies are read on when they
     * depend on the time of day, such as "Europe/Amsterdam". The API checks
     * that it is a name the runtime lists (shared/time-zone.ts); GMT+00, as
     * "UTC", until the owner picks another. Seasons never read it, as they turn
     * over at midnight GMT+00 for every pod.
     */
    timeZone: text("time_zone").notNull().default("UTC"),
    /** SHA-256 hex of the owner key. The key itself is never stored. */
    ownerKeyHash: text("owner_key_hash").notNull(),
    /**
     * SHA-256 hex of the invite link's key, or null for a pod made before
     * invite links existed. The key lets its holder record games and claim a
     * name; it never owns the pod. Like the owner key, the key itself is never
     * stored.
     */
    inviteKeyHash: text("invite_key_hash"),
    /**
     * Set by the site's administrator: the pod is left out of the Pods board
     * and out of how many pods hold each trophy. Its own page, its games and
     * its trophies are untouched, and it returns when the mark is cleared.
     */
    hiddenFromLeaderboard: boolean("hidden_from_leaderboard").notNull().default(false),
    /**
     * When an owner asked to delete the pod, or null while none has. From then
     * the pod is archived, and nothing in it can be changed until an owner
     * cancels or the pod is deleted (shared/pod-deletion.ts). Nothing is
     * removed when the pod is deleted: its games, its trophies and its figures
     * stay.
     */
    deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
    /**
     * When the pod is deleted. When the owner who asked was the only one in
     * the pod it is the moment they asked: the pod is deleted at once. It is
     * POD_DELETION_DAYS days after the request when anyone else is in the pod.
     * Null until an owner asks, and for a deletion asked for before this
     * column existed: such a pod is deleted POD_DELETION_DAYS days after its
     * request. Like the request, it is compared with the clock each time the
     * pod is read, so no stored mark has to be set when it passes.
     */
    deletionDueAt: timestamp("deletion_due_at", { withTimezone: true }),
    /**
     * The account that asked to delete the pod, when it was signed in as an
     * owner of the pod, or null for an owner who holds only the owner link.
     */
    deletionRequestedByUserId: text("deletion_requested_by_user_id"),
    /**
     * How the owner who asked was named at the time: an account's ID, or its
     * display name while it had not chosen one. Null for an owner who holds
     * only the owner link. It is kept as it was written, so the pod's page can
     * say who asked without looking the account up.
     */
    deletionRequestedByName: text("deletion_requested_by_name"),
    /** When trophies first began counting for this pod. Null until they are worked out. */
    trophiesStartedAt: timestamp("trophies_started_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A pod's name is its address, so two pods can never share one, even when
    // two creations or renames arrive together or differ only by case.
    uniqueIndex("pods_name_unique").on(sql`lower(${table.name})`),
    check("pods_name_valid", sql`${table.name} ~ ${POD_NAME_PATTERN}`),
    check(
      "pods_accent_valid",
      sql`${table.accent} in ('gold', 'white', 'blue', 'black', 'red', 'green')`,
    ),
  check(
    "pods_pattern_valid",
    sql`${table.pattern} in ('grid', 'scanlines', 'stars', 'plain')`,
  ),
  check(
    "pods_banner_scene_valid",
    sql`${table.bannerScene} in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city')`,
  ),
  // LIMITS.podTimeZone, written into the rule itself. Which names are real
  // time zones is checked by the API, as the list belongs to the runtime.
  check(
    "pods_time_zone_length",
    sql`char_length(${table.timeZone}) between 1 and ${sql.raw(String(LIMITS.podTimeZone))}`,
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
    /** The account that claimed this name, if any. */
    accountId: text("account_id"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    /**
     * True for the one roster name the pod's creator claimed as their own
     * when the pod was made. It reserves the name without an account; a
     * partial unique index below keeps it to one name in a pod.
     */
    isCreator: boolean("is_creator").notNull().default(false),
    /**
     * The points this name counts for now, kept up to date when the pod's
     * trophies are worked out: a step counts while the pod's games still
     * support it. An account's experience is the sum of these figures over the
     * names it has claimed, in every pod, in one grouped query.
     */
    points: integer("points").notNull().default(0),
    /** SHA-256 hex of the personal link token; cleared when the name is claimed. */
    claimTokenHash: text("claim_token_hash"),
    claimTokenCreatedAt: timestamp("claim_token_created_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A player's name is unique within a pod, ignoring case.
    uniqueIndex("players_pod_name_unique").on(table.podId, sql`lower(${table.name})`),
    // A pod has one creator, so at most one of its names may carry the creator's mark.
    uniqueIndex("players_one_creator").on(table.podId).where(sql`${table.isCreator}`),
    index("players_account_id_idx").on(table.accountId),
    check(
      "players_tagline_length",
      sql`${table.tagline} is null or char_length(${table.tagline}) <= 120`,
    ),
    check(
      "players_accent_valid",
      sql`${table.accent} is null or ${table.accent} in ('gold', 'white', 'blue', 'black', 'red', 'green')`,
    ),
    check("players_points_not_negative", sql`${table.points} >= 0`),
  ],
);

/**
 * An account's hashtag name, and the ID it makes with the account's display
 * name. The display name itself stays in the sign-in service's user table; the
 * hashtag name is the app's own. `account_id_lower` is the ID in lower case and
 * carries a unique index, so two accounts can never share an ID, even when two
 * sign-ups or renames arrive together. The server recomputes it whenever the
 * display name or the hashtag name changes.
 */
export const accountNames = pgTable(
  "account_names",
  {
    userId: text("user_id").primaryKey(),
    /** The hashtag name, in the casing the person typed. */
    hashtag: text("hashtag").notNull(),
    /** The account's ID in lower case: display name, `#`, hashtag name. */
    accountIdLower: text("account_id_lower").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("account_names_account_id_lower_unique").on(table.accountIdLower),
    check(
      "account_names_hashtag_length",
      sql`char_length(${table.hashtag}) between 1 and 20`,
    ),
    check("account_names_hashtag_valid", sql`${table.hashtag} ~ '^[A-Za-z0-9_-]+$'`),
    // DISPLAY_NAME_MAX (60), a # and HASHTAG_MAX (20), written into the rule itself.
    check(
      "account_names_account_id_lower_length",
      sql`char_length(${table.accountIdLower}) between 1 and 81`,
    ),
  ],
);

/**
 * An account's settings. There is a row for each account that has changed
 * one of them; until then the defaults stand in, and so each column has the
 * default written into it.
 */
export const accountSettings = pgTable(
  "account_settings",
  {
    userId: text("user_id").primaryKey(),
    /** Who may open the account's public profile. */
    profileVisibility: text("profile_visibility").$type<ProfileVisibility>().notNull().default("everyone"),
    /** Whether the public profile lists the pods the account is in. */
    showPods: boolean("show_pods").notNull().default(true),
    /** Who may see the account's extended stats on its public profile. */
    statsVisibility: text("stats_visibility").$type<StatsVisibility>().notNull().default("everyone"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("account_settings_profile_visibility_valid", sql`${table.profileVisibility} in ('everyone', 'pods')`),
    check(
      "account_settings_stats_visibility_valid",
      sql`${table.statsVisibility} in ('everyone', 'pods', 'private')`,
    ),
  ],
);

/**
 * The player card an account has saved: what stands for it wherever its name
 * appears. Only the account itself may change it, and it is always saved as a
 * whole. There is a row for each account that has saved a card; until then the
 * default card stands in.
 */
export const accountCards = pgTable(
  "account_cards",
  {
    userId: text("user_id").primaryKey(),
    body: text("body").$type<CardBody>().notNull(),
    hair: text("hair").$type<CardHair>().notNull(),
    skin: text("skin").$type<CardSkin>().notNull(),
    art: text("art").$type<CardArt>().notNull(),
    /** The mana colors of the card's cost as the letters WUBRG, in that order. Empty for a colorless card. */
    colors: text("colors").notNull(),
    flavor: text("flavor"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("account_cards_body_valid", sql`${table.body} in ('slim', 'sturdy', 'broad', 'short')`),
    check(
      "account_cards_hair_valid",
      sql`${table.hair} in ('short', 'long', 'spiky', 'bald', 'bun', 'curly')`,
    ),
    check(
      "account_cards_skin_valid",
      sql`${table.skin} in ('pale', 'light', 'tan', 'brown', 'green', 'sage', 'blue', 'violet', 'ember', 'stone')`,
    ),
    check(
      "account_cards_art_valid",
      sql`${table.art} in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city')`,
    ),
    check("account_cards_colors_valid", sql`${table.colors} ~ '^[WUBRG]{0,5}$'`),
    check(
      "account_cards_flavor_length",
      // The limit is written into the rule itself, not sent as a value: a rule is part of the table.
      sql`${table.flavor} is null or char_length(${table.flavor}) <= ${sql.raw(String(LIMITS.cardFlavor))}`,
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
  /** Scryfall's crop of the card's art alone, without the frame or any text. */
  artUrl: text("art_url"),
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
    /** True when this player had a turn 1 Sol Ring in this game. */
    turnOneSolRing: boolean("turn_one_sol_ring").notNull().default(false),
    /** Seat order at the table, zero-based. */
    position: integer("position").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.gameId, table.playerId], name: "game_players_pkey" }),
    index("game_players_player_id_idx").on(table.playerId),
  ],
);

/**
 * A deck a roster name keeps: the commander it is built around and the
 * nickname its player gave it, such as "Roku goad". The decks are offered
 * when a game is recorded, so a player who owns two builds of one commander
 * can pick between them. A game keeps only the commander it played with.
 */
export const playerDecks = pgTable(
  "player_decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** The commander the deck is built around, as a Scryfall card id. */
    commanderCardId: text("commander_card_id").notNull(),
    /** The player's own name for the deck, or null when they gave it none. */
    nickname: text("nickname"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("player_decks_player_id_idx").on(table.playerId),
    // One name may hold two builds of a commander, but not two decks with the
    // same commander and the same nickname. Nulls count as equal here, so two
    // nameless decks of one commander are refused as well.
    unique("player_decks_commander_nickname_unique")
      .on(table.playerId, table.commanderCardId, table.nickname)
      .nullsNotDistinct(),
    // LIMITS.deckNickname, written into the rule itself: a rule is part of the table.
    check(
      "player_decks_nickname_length",
      sql`${table.nickname} is null or char_length(${table.nickname}) between 1 and ${sql.raw(String(LIMITS.deckNickname))}`,
    ),
  ],
);

/**
 * A deck an account keeps on its profile: the commander it is built around,
 * the nickname its player gave it and, optionally, a link to its list, a
 * video or a primer. The decks belong to the account, not to a pod: the same
 * ones are offered in every pod where the account has a name. A game keeps
 * only the commander it played with.
 */
export const accountDecks = pgTable(
  "account_decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    /** The commander the deck is built around, as a Scryfall card id. */
    commanderCardId: text("commander_card_id").notNull(),
    /** The player's own name for the deck, or null when they gave it none. */
    nickname: text("nickname"),
    /** An http or https address of the deck's list, video or primer, or null. */
    link: text("link"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("account_decks_user_id_idx").on(table.userId),
    // One account may hold two builds of a commander, but not two decks with the
    // same commander and the same nickname; two nameless decks count as the same.
    unique("account_decks_commander_nickname_unique")
      .on(table.userId, table.commanderCardId, table.nickname)
      .nullsNotDistinct(),
    // LIMITS.deckNickname and LIMITS.deckLink, written into the rules themselves.
    check(
      "account_decks_nickname_length",
      sql`${table.nickname} is null or char_length(${table.nickname}) between 1 and ${sql.raw(String(LIMITS.deckNickname))}`,
    ),
    check(
      "account_decks_link_length",
      sql`${table.link} is null or char_length(${table.link}) between 1 and ${sql.raw(String(LIMITS.deckLink))}`,
    ),
    // A link is a web address: the API checks that it is well formed.
    check(
      "account_decks_link_scheme",
      sql`${table.link} is null or ${table.link} ~* '^https?://'`,
    ),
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

/**
 * The site's administrators: the accounts that may use the site's
 * administration. The account rows themselves belong to the sign-in service
 * and are never written here; this table only says who is an administrator,
 * so appointing one changes nothing in the service's own tables.
 */
export const siteAdmins = pgTable("site_admins", {
  userId: text("user_id").primaryKey(),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The settings of the whole site, which no one pod owns. There is one row;
 * until the administrator sets anything, no row exists and the defaults
 * stand in.
 */
export const siteSettings = pgTable(
  "site_settings",
  {
    id: integer("id").primaryKey().default(1),
    /** The announcement shown on every page, or null while there is none. */
    announcement: text("announcement"),
    /**
     * A new value whenever the announcement changes, so a browser can tell a
     * new announcement from one it has already closed.
     */
    announcementId: text("announcement_id"),
    /**
     * The choices that are switched off for the whole site, by list, as the
     * lists of `SiteSwitches` in shared/site.ts. An empty object offers every
     * choice. Nothing new can be added here: a choice the app does not hold
     * is refused before it reaches the table.
     */
    switchedOff: jsonb("switched_off").$type<SiteSwitches>().notNull().default(sql`'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("site_settings_one_row", sql`${table.id} = 1`),
    // LIMITS.announcement, written into the rule itself, as a rule is part of the table.
    check(
      "site_settings_announcement_length",
      sql`${table.announcement} is null or char_length(${table.announcement}) <= ${sql.raw(String(LIMITS.announcement))}`,
    ),
    check("site_settings_switched_off_object", sql`jsonb_typeof(${table.switchedOff}) = 'object'`),
  ],
);

/**
 * The fonts the administrator uploaded, one row for each slot that has one
 * ("display" or "body"). A slot with no row uses the app's own font. The
 * file's bytes are kept here, so they survive deployments and never become
 * part of the app's own files.
 */
export const siteFonts = pgTable(
  "site_fonts",
  {
    slot: text("slot").primaryKey(),
    data: fileBytes("data").notNull(),
    format: text("format").notNull(),
    fileName: text("file_name").notNull(),
    bytes: integer("bytes").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("site_fonts_slot_valid", sql`${table.slot} in ('display', 'body')`),
    check("site_fonts_format_valid", sql`${table.format} in ('woff2', 'woff', 'truetype', 'opentype')`),
    // LIMITS.fontBytes, written into the rule itself, as a rule is part of the table.
    check("site_fonts_bytes_range", sql`${table.bytes} between 1 and ${sql.raw(String(LIMITS.fontBytes))}`),
    // The column holds exactly as many bytes as it says it does.
    check("site_fonts_bytes_match", sql`octet_length(${table.data}) = ${table.bytes}`),
  ],
);

/**
 * The pictures the administrator uploaded in place of the app's own picture
 * icons, one row for each slot that has one. A slot with no row uses the
 * app's own picture.
 */
export const sitePictures = pgTable(
  "site_pictures",
  {
    slot: text("slot").primaryKey(),
    data: fileBytes("data").notNull(),
    fileName: text("file_name").notNull(),
    bytes: integer("bytes").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // The slots are written into the rule itself, not sent as values: a rule is part of the table.
    check(
      "site_pictures_slot_valid",
      sql`${table.slot} in (${sql.raw(PICTURE_ICON_SLOTS.map((slot) => `'${slot}'`).join(", "))})`,
    ),
    // The limits of shared/site.ts, written into the rules themselves.
    check("site_pictures_bytes_range", sql`${table.bytes} between 1 and ${sql.raw(String(PICTURE_MAX_BYTES))}`),
    check("site_pictures_bytes_match", sql`octet_length(${table.data}) = ${table.bytes}`),
    check(
      "site_pictures_size_range",
      sql`${table.width} between 1 and ${sql.raw(String(PICTURE_MAX_SIDE))} and ${table.height} between 1 and ${sql.raw(String(PICTURE_MAX_SIDE))}`,
    ),
  ],
);

/**
 * The pixel icons the administrator drew or uploaded in place of the app's
 * own glyphs and card symbols. An icon is a 12 by 12 grid of palette names,
 * with a dot for an empty cell, so it is kept as text and drawn by the same
 * code that draws the app's own.
 */
export const sitePixelIcons = pgTable(
  "site_pixel_icons",
  {
    slot: text("slot").primaryKey(),
    cells: jsonb("cells").$type<string[][]>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("site_pixel_icons_cells_array", sql`jsonb_typeof(${table.cells}) = 'array'`)],
);

/**
 * The seasons the administrator set up: a number, and the look (one color
 * scheme and one scene) that dresses the front door and the Pods board while
 * the season runs. The calendar of the seasons stays in shared/season.ts; a
 * season with no row here has no number and no look.
 */
export const siteSeasons = pgTable(
  "site_seasons",
  {
    /** The season's id, the month it starts in as YYYY-MM. */
    id: text("id").primaryKey(),
    number: integer("number").notNull().unique(),
    accent: text("accent").$type<PodAccent>().notNull(),
    scene: text("scene").$type<BannerScene>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // A season starts in January, May or September.
    check("site_seasons_id_valid", sql`${table.id} ~ '^[0-9]{4}-(01|05|09)$'`),
    check("site_seasons_number_positive", sql`${table.number} >= 1`),
    check("site_seasons_accent_valid", sql`${table.accent} in ('gold', 'white', 'blue', 'black', 'red', 'green')`),
    check(
      "site_seasons_scene_valid",
      sql`${table.scene} in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city')`,
    ),
  ],
);

export type PodRow = typeof pods.$inferSelect;
export type PlayerRow = typeof players.$inferSelect;
export type CommanderRow = typeof commanders.$inferSelect;
export type GameRow = typeof games.$inferSelect;
export type GamePlayerRow = typeof gamePlayers.$inferSelect;
export type PodMemberRow = typeof podMembers.$inferSelect;
export type TrophyAwardRow = typeof trophyAwards.$inferSelect;
export type AccountCardRow = typeof accountCards.$inferSelect;
export type AccountNameRow = typeof accountNames.$inferSelect;
