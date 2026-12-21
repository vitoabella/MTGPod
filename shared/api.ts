/**
 * The agreement between the API (server/) and the web app (src/).
 * Both sides import these types, so a change here is caught by both type checks.
 */

import type { GameSort } from "./game-history";
import { POD_NAME_MAX } from "./pod-name";
import type { PodDeletion } from "./pod-deletion";
import { publicProfilePath } from "./public-profile";
import type {
  FontFormat,
  FontSlot,
  PictureIconSlot,
  PixelIconSlot,
  SiteOptions,
  SiteSwitches,
} from "./site";
import type { AccountPerformance, PlayerRecord } from "./stats";
import type { TrophyOwner } from "./trophies";

export type ManaColor = "W" | "U" | "B" | "R" | "G";

/** A Magic card that can be a commander. Its data comes from Scryfall. */
export type CommanderCard = {
  /** Scryfall's id for the card. */
  id: string;
  name: string;
  colorIdentity: ManaColor[];
  /** For example "{1}{W}{B}". */
  manaCost: string | null;
  typeLine: string | null;
  /** Address of Scryfall's small image of the whole card. */
  imageUrl: string | null;
  /**
   * Address of Scryfall's crop of the card's art alone: no frame and no text.
   * Null for a card cached before the art was kept (it is fetched again the
   * next time it is shown) or for a card Scryfall has no picture of.
   */
  artUrl: string | null;
  /**
   * The address of the card's page on scryfall.com, as Scryfall gives it. Null
   * for a card cached before the address was kept; such a card shows its name
   * without a link until it is fetched again.
   */
  scryfallUri: string | null;
  artist: string | null;
  /** The code of the set the card image comes from, for example "2x2". */
  setCode: string | null;
  /** The name of that set, for example "Double Masters 2022". */
  setName: string | null;
};

/**
 * The accent color a pod or a player may choose. Each is one of the five mana
 * colors, or the arcade gold the design starts with.
 */
export type PodAccent = "gold" | "white" | "blue" | "black" | "red" | "green";

export const POD_ACCENTS: readonly PodAccent[] = ["gold", "white", "blue", "black", "red", "green"];

/** The pattern behind a pod's page. */
export type PodPattern = "grid" | "scanlines" | "stars" | "plain";

export const POD_PATTERNS: readonly PodPattern[] = ["grid", "scanlines", "stars", "plain"];

/** How a pod's page is dressed. */
export type PodSkin = {
  accent: PodAccent;
  pattern: PodPattern;
};

export const DEFAULT_POD_SKIN: PodSkin = { accent: "gold", pattern: "grid" };

/** Five lands, a city at night and the quiet dark the cabinet starts in. */
const PLACES = ["void", "plains", "island", "swamp", "mountain", "forest", "city"] as const;

/** The scenes a pod's banner can be set in: five lands, a city at night and the quiet dark a pod starts in. */
export type BannerScene = (typeof PLACES)[number];

export const BANNER_SCENES: readonly BannerScene[] = [...PLACES];

/** The scene every pod starts with, until one of its members picks another. */
export const DEFAULT_BANNER_SCENE: BannerScene = "void";

/** The bodies a player card's character is built on. */
export type CardBody = "slim" | "sturdy" | "broad" | "short";

export const CARD_BODIES: readonly CardBody[] = ["slim", "sturdy", "broad", "short"];

/** The hair a player card's character wears. */
export type CardHair = "short" | "long" | "spiky" | "bald" | "bun" | "curly";

export const CARD_HAIRS: readonly CardHair[] = ["short", "long", "spiky", "bald", "bun", "curly"];

/** The skin a player card's character is painted in: four human tones and colors from the game's creatures. */
export type CardSkin = "pale" | "light" | "tan" | "brown" | "green" | "sage" | "blue" | "violet" | "ember" | "stone";

export const CARD_SKINS: readonly CardSkin[] = [
  "pale",
  "light",
  "tan",
  "brown",
  "green",
  "sage",
  "blue",
  "violet",
  "ember",
  "stone",
];

/** The art behind the character on a player card: the same places a banner can be set in. */
export type CardArt = (typeof PLACES)[number];

export const CARD_ARTS: readonly CardArt[] = [...PLACES];

/**
 * A player card: the pixel-art Magic card front that stands for an account
 * wherever its name appears. Its character is built from a body, a hair and
 * a skin, and stands as the main figure of its art. The card's other facts
 * (its title, cost, type and stats) follow from the account and are never
 * chosen here.
 */
export type PlayerCard = {
  body: CardBody;
  hair: CardHair;
  skin: CardSkin;
  art: CardArt;
  /** The mana colors of its cost, in the order W, U, B, R, G. Empty for a colorless card. */
  colors: ManaColor[];
  /** Its flavor text, at most `LIMITS.cardFlavor` characters. Null leaves the text box empty. */
  flavor: string | null;
};

/** The card an account carries until it saves one of its own. */
export const DEFAULT_PLAYER_CARD: PlayerCard = {
  body: "sturdy",
  hair: "short",
  skin: "light",
  art: "void",
  colors: [],
  flavor: null,
};

/**
 * How a pod's banner is dressed: the scene its members stand in. Who stands
 * there is not chosen here: every roster name stands in the banner, as the
 * character of the account that claimed it or, for an unclaimed name, as a
 * shadow with a question mark.
 */
export type PodBanner = {
  scene: BannerScene;
};

/** The banner of a pod that has not chosen a scene yet. */
export const DEFAULT_POD_BANNER: PodBanner = { scene: DEFAULT_BANNER_SCENE };

/**
 * The tags a game could once carry. They are legacy: new games mark the players
 * who had a turn 1 Sol Ring instead, and a save no longer accepts these tags.
 * An old game keeps its list so it can still be read.
 */
export const FLAVOR_TAGS = ["Turn 1 Sol Ring", "One-sided win"] as const;

export type FlavorTag = (typeof FLAVOR_TAGS)[number];

export function isFlavorTag(value: unknown): value is FlavorTag {
  return (FLAVOR_TAGS as readonly unknown[]).includes(value);
}

/** The one-sidedness score of a win, from a close game to a total blowout. */
export const ONE_SIDEDNESS_MIN = 1;
export const ONE_SIDEDNESS_MAX = 5;

/** Lengths and sizes both sides enforce. */
export const LIMITS = {
  /**
   * A whole pod name: its display name, the `#` and its hashtag name. The
   * two halves have their own limits in shared/pod-name.ts.
   */
  podName: POD_NAME_MAX,
  podTagline: 120,
  playerName: 40,
  /** Longest line a player may show on their page. */
  playerTagline: 120,
  /** Longest flavor text a player card may print. */
  cardFlavor: 120,
  /** Most players a pod may have on its roster, and so most figures in its banner. */
  playersPerPod: 16,
  /** Fewest and most players at one table. */
  tableMin: 2,
  tableMax: 8,
  /** How the game was won: one line, or a short paragraph. Notes hold the longer story. */
  howWon: 300,
  notes: 500,
  commanderQuery: 100,
  idempotencyKeyMin: 8,
  idempotencyKeyMax: 64,
  /** The turn a game ended on. */
  turnCountMin: 1,
  turnCountMax: 99,
  /** Longest announcement the administrator may show on every page. */
  announcement: 280,
  /** Largest font file the administrator may upload, in bytes. */
  fontBytes: 2 * 1024 * 1024,
  /** Longest name of an uploaded font or picture shown on the Admin page. */
  uploadedName: 120,
  /** The bracket a table played at, from the most casual to the strongest. */
  bracketMin: 1,
  bracketMax: 5,
  /** Brackets move in tenths: a table sits at 2.7, rarely exactly at 3. */
  bracketStep: 0.1,
  /** Fewest games a pod needs before the leaderboard ranks it, and before its trophies count toward rarity. */
  rankedPodGames: 5,
  /** Fewest ranked pods before any trophy shows how many pods hold it. */
  rarityMinPods: 5,
  /** Most of the pod's rarest trophies shown beside its name. */
  rarestTrophies: 3,
  /** Fewest games a player needs before their win rate can be the pod's best. */
  topWinRateGames: 10,
  /** Fewest wins in a row before a run can be the pod's longest. */
  winRunGames: 3,
  /** Most nights the statistics page lists as the busiest. */
  busiestNights: 10,
  email: 254,
  passwordMin: 8,
  passwordMax: 200,
  /** Longest search text for the game history. */
  gameSearch: 100,
  /** Longest name of a pod's locality, an IANA time zone such as "America/Argentina/ComodRivadavia". */
  podTimeZone: 64,
  /** Longest nickname a player may give one of their decks, such as "Roku goad". */
  deckNickname: 40,
  /** Most decks one roster name, or one account, may keep, so the chooser at the table stays short. */
  decksPerPlayer: 8,
  /** Longest link a deck may carry, to a deck list, a video or a primer. */
  deckLink: 500,
} as const;

export type PodSummary = {
  /**
   * The pod's name, `DisplayName#HashtagName` such as `Vitos_Pod#Best`, in
   * the casing its owner typed. It is unique over the site ignoring case,
   * and it is the pod's address: `podNamePath(name)` in shared/pod-name.ts
   * makes the link every page uses.
   */
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  /** Ids of the seasons that have recorded games, newest first. The current season is always included. */
  seasonIds: string[];
  /** How the pod's page is dressed. */
  skin: PodSkin;
  /** The scene the pod's banner is set in. */
  banner: PodBanner;
  /**
   * The pod's locality: the IANA time zone its clock keeps for trophies that
   * depend on the time of day, such as "Europe/Amsterdam". "UTC" (GMT+00)
   * until the owner picks another. Seasons never read it: they turn over at
   * midnight GMT+00 for every pod. See shared/time-zone.ts.
   */
  timeZone: string;
  /**
   * The pod's deletion, while an owner has asked to delete it and after the pod
   * is deleted; null on every other pod. A pod that is pending deletion is
   * archived: it stays open, but nothing in it can be changed until an owner
   * cancels. See shared/pod-deletion.ts.
   */
  deletion: PodDeletion | null;
};

/**
 * An account's display name and hashtag name, and the ID the two make. The
 * display name is the name the sign-in service keeps; the hashtag name is the
 * app's own. Both are shown in the casing the person typed.
 */
export type AccountIdentity = {
  /** The display name, as typed. It may repeat between accounts. */
  displayName: string;
  /** The hashtag name, as typed. It may repeat under another display name. */
  hashtag: string;
  /** The display name, a `#`, and the hashtag name: `Vito#the_Powerful`. Unique ignoring case. */
  accountId: string;
};

/**
 * What a claimed roster name carries about the person behind it: the account's
 * ID, their experience over every pod, and the level and title that experience
 * reaches. See `progressFor` in shared/level.ts.
 */
export type PlayerProgress = {
  /**
   * The account's ID, the handle that tells players apart. Null for an account
   * made before account IDs existed that has not chosen one yet.
   */
  accountId: string | null;
  /**
   * Experience: the trophy points of every roster name this account has
   * claimed, in every pod, counted the way the trophy room counts a player's
   * points.
   */
  points: number;
  level: number;
  /** The title that goes with the level, in words. */
  title: string;
  /** How many more points the next level needs. */
  toNextLevel: number;
  /** The account's display name: the title of its player card. */
  displayName: string;
  /** The account's record over every pod it has a name in: the stats on its player card. */
  games: number;
  wins: number;
  /** How many trophies the account has earned over every pod. */
  trophies: number;
};

/**
 * One deck a roster name keeps: a commander and, when the player gave it
 * one, a nickname. Two decks may share a commander, as "Roku goad" and
 * "Roku default" do; the nickname is what tells them apart at the table.
 */
export type PlayerDeck = {
  id: string;
  /** The player's own name for the deck, or null when they gave it none. */
  nickname: string | null;
  commander: CommanderCard;
  /**
   * Where the deck's list, video or primer lives, for a deck the account keeps
   * on its profile. Absent for a deck kept on a pod's settings, which carries none.
   */
  link?: string | null;
};

/**
 * One deck an account keeps on its profile: the commander it is built around,
 * the nickname the account gave it (such as "Roku goad"), when it gave one, and
 * an optional link to its list, video or primer. The same decks are offered in
 * every pod where the account has a name; a game keeps only the commander.
 */
export type AccountDeck = {
  id: string;
  nickname: string | null;
  /** An http or https address, or null when the account gave none. */
  link: string | null;
  commander: CommanderCard;
};

/** The deck's name as it is shown: its nickname, or its commander's name when it has none. */
export function deckName(deck: Pick<AccountDeck, "nickname" | "commander">): string {
  return deck.nickname ?? deck.commander.name;
}

export type PlayerSummary = {
  id: string;
  name: string;
  /** The commander the player usually plays. */
  commander: CommanderCard | null;
  /** The decks the player keeps, in the order they were added. Offered when a game is recorded. */
  decks: PlayerDeck[];
  /** True when someone has claimed this name by linking it to their account. */
  claimed: boolean;
  /**
   * True for the one roster name the pod's creator claimed as their own when
   * the pod was made. It stands apart from `claimed`: the creator's mark
   * reserves the name without an account, and only the creator may link it to
   * one. The API always sends it; sample data built before the mark existed
   * leaves it out, which reads as false.
   */
  creator?: boolean;
  /** A line the player chose for their page, such as a motto. */
  tagline: string | null;
  /** The accent the player chose for their page, or null for the pod's accent. */
  accent: PodAccent | null;
  /**
   * The player card of the account that claimed this name. Until the account
   * saves a card it is the default one, and its character stands in the pod's
   * banner. Null when nobody has claimed the name: a shadow with a question
   * mark stands there instead, and the card is the Unclaimed one.
   */
  card: PlayerCard | null;
  /**
   * The level, title and experience of the account that claimed this name. Null
   * when nobody has claimed it: an unclaimed name carries no level.
   */
  progress: PlayerProgress | null;
  /**
   * The date of the first game this name sat down for in its pod, as
   * YYYY-MM-DD, or null before its first game. It says which season an
   * unclaimed name's card belongs to.
   */
  firstPlayedOn?: string | null;
};

export type GamePlayer = {
  playerId: string;
  /** The commander this player used in this game. */
  commander: CommanderCard | null;
  /**
   * True when this player had a turn 1 Sol Ring in this game. False for games
   * recorded before the mark was asked, and for a player who had none.
   */
  turnOneSolRing: boolean;
};

export type GameRecord = {
  id: string;
  /** Day of play, YYYY-MM-DD. */
  playedOn: string;
  /** When the game was recorded, as an ISO date-time. */
  createdAt: string;
  winnerId: string;
  /** Everyone at the table, the winner included. */
  table: GamePlayer[];
  /**
   * The old flavor tags of a game recorded before they were replaced with a
   * mark on each player. Kept for reading only: new saves always store an empty
   * list, so an old game's tags disappear when it is edited.
   */
  flavor: FlavorTag[];
  /** How the game was won, in the recorder's words. */
  howWon: string | null;
  /**
   * How one-sided the game was, from `ONE_SIDEDNESS_MIN` to
   * `ONE_SIDEDNESS_MAX`. Null only for games recorded before it was asked;
   * every new or edited game must have it.
   */
  oneSidedness: number | null;
  notes: string | null;
  /**
   * The turn the game ended on. Null only for games recorded before this was
   * asked; every new or edited game must have it.
   */
  turnCount: number | null;
  /**
   * The bracket the table played at, from `LIMITS.bracketMin` to
   * `LIMITS.bracketMax` in steps of `LIMITS.bracketStep`. The whole numbers
   * are the five brackets Wizards of the Coast names; the tenths between say
   * how far a table sits above one and below the next. Null only for games
   * recorded before it was asked; every new or edited game must have it.
   * Only the number is stored: the names of the brackets change.
   */
  bracket: number | null;
  /** The trophies this game earned or raised. Empty for most games. */
  awards: GameAward[];
};

/**
 * True when a player at the table had a turn 1 Sol Ring, or when an old game
 * still carries the old tag. A game with only the tag does not say who had it.
 */
export function hadTurnOneSolRing(game: {
  table: readonly { turnOneSolRing: boolean }[];
  flavor: readonly string[];
}): boolean {
  return game.table.some((seat) => seat.turnOneSolRing) || game.flavor.includes("Turn 1 Sol Ring");
}

/** A trophy step that one game earned or raised. See shared/trophies.ts for the trophies. */
export type GameAward = {
  trophyId: string;
  owner: TrophyOwner;
  /** The player who earned it, for a player trophy. */
  playerId: string | null;
  /** The step, counting the lowest step as 0. */
  tier: number;
};

/** A trophy step as it was earned: what the award screen plays. */
export type TrophyAwardEvent = GameAward & {
  id: string;
  points: number;
  /** The game that earned it. */
  gameId: string;
  /** When it was awarded, as an ISO date-time. */
  earnedAt: string;
  /** True when it was awarded for games recorded before trophies existed. */
  fromArchive: boolean;
};

/** How one trophy stands for its owner now. */
export type TrophyState = {
  trophyId: string;
  owner: TrophyOwner;
  playerId: string | null;
  /** The highest step that has been earned, counting the lowest step as 0. */
  tier: number;
  /**
   * The points this trophy counts for now: the highest earned step that the
   * pod's games still support, or 0 when they no longer support any step.
   */
  points: number;
  /** When the trophy was first earned, as an ISO date-time. */
  earnedAt: string;
  fromArchive: boolean;
};

/** A pod's trophies. Public, like its statistics. */
export type PodTrophiesResponse = {
  /** One entry for each trophy that has been earned, by the pod or by a player. */
  awards: TrophyState[];
  points: {
    /**
     * The pod's points: its own trophies plus the trophies its players earned
     * in this pod. A player's trophies from their other pods never count.
     */
    pod: number;
    /** Points by player id, from awards stored for this pod. Only players with points are listed. */
    players: Record<string, number>;
  };
  /** How many pods hold each trophy. */
  rarity: TrophyRarity;
};

/**
 * How common a trophy is over the pods the leaderboard ranks (those with at
 * least `LIMITS.rankedPodGames` recorded games).
 */
export type TrophyRarity = {
  /** How many pods the leaderboard ranks. */
  rankedPods: number;
  /**
   * For each trophy id, how many of those pods hold it. Every awarded trophy is
   * present, with 0 when none of them holds it.
   *
   * While `rankedPods` is below `LIMITS.rarityMinPods`, these counts say
   * nothing useful: no trophy shows how many pods hold it, and the rarest
   * trophies are the ones with the highest steps instead.
   */
  podsByTrophy: Record<string, number>;
};

/** One pod on the leaderboard. Only pods with at least five recorded games are listed. */
export type LeaderboardEntry = {
  rank: number;
  pod: PodSummary;
  /**
   * The pod's points: its own trophies plus the trophies its players earned in
   * this pod. The board is ranked by this.
   */
  points: number;
  games: number;
  players: number;
  /** How many trophies the pod and its players hold. */
  trophies: number;
};

export type LeaderboardResponse = {
  scope: "all" | "season";
  /** The season a seasonal list covers, or null for the all-time list. */
  seasonId: string | null;
  pods: LeaderboardEntry[];
};

/** What a signed-in visitor is, as far as the pod pages are concerned. */
export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

/** A member's role in a pod. Members are accounts; the owner key is not a role. */
export type PodRole =
  /** May do everything, including changing the pod and managing members. */
  | "owner"
  /** May record, edit and delete games, and add players. */
  | "recorder"
  /** May see the games of a private pod. */
  | "member";

/** What the caller may do with a pod. */
export type PodAccess = {
  /** True for the owner key or for an account with the owner role. */
  isOwner: boolean;
  /** True for anyone who may record games: the owner key, the invite key, an owner or a recorder. */
  canRecord: boolean;
  /**
   * True for anyone who may claim an open roster name with an account: a
   * browser holding the invite link's key or the owner key, or an account with
   * a role in the pod. Signing in is still needed to claim.
   */
  canClaim: boolean;
  /** False when the pod is private and the caller holds neither key and has no role in the pod. */
  canViewGames: boolean;
  /** The signed-in visitor's role in this pod, or null. */
  role: PodRole | null;
  /** The signed-in visitor, or null. */
  user: SessionUser | null;
  /** The roster name this account has claimed in this pod, or null. */
  playerId: string | null;
  /**
   * True when the site's administrator has hidden this pod from the Pods
   * board. Said to the pod's owners only, so they know why it is not there.
   */
  hiddenFromBoard: boolean;
  /**
   * True for an owner who is the only one in the pod, so that asking to
   * delete it deletes it at once. When anyone else is in the pod the pod is
   * archived for POD_DELETION_DAYS days first, and this is false. False for
   * everyone who is not an owner.
   */
  deletesAtOnce: boolean;
};

export type PlayerInput = {
  name: string;
  /** A Scryfall card id, or null when the player has no commander yet. */
  commanderCardId: string | null;
};

export type CreatePodRequest = {
  /** The pod's name, typed as `DisplayName#HashtagName`. Spaces are kept as underscores; see shared/pod-name.ts. */
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  /** Players are only names. Nobody needs an account to be on the roster. */
  players: PlayerInput[];
  /**
   * The place in `players` of the roster name the creator claims as their
   * own, or null for none. A pod has at most one such name.
   */
  claimedPlayerIndex?: number | null;
};

export type CreatePodResponse = {
  pod: PodSummary;
  /**
   * The pod's owner key. It is returned only once, when the pod is created.
   * Whoever presents it owns the pod: they may record games and manage it.
   */
  ownerToken: string;
  /**
   * The key of the pod's invite link, the one link its creator sends to the
   * people they play with. It is returned only once, when the pod is created
   * or a new invite link is made (`InviteLinkResponse`). Whoever presents it
   * may record games and claim a roster name with an account, and nothing more.
   */
  inviteToken: string;
};

/** A new invite link for a pod, made by its owner. The key is shown once; the API keeps only its hash. */
export type InviteLinkResponse = {
  inviteToken: string;
};

export type SaveGameRequest = {
  playedOn: string;
  winnerId: string;
  table: {
    playerId: string;
    commanderCardId: string | null;
    /** True when this player had a turn 1 Sol Ring. Left out means false. */
    turnOneSolRing?: boolean;
  }[];
  howWon: string | null;
  /** How one-sided the game was, from `ONE_SIDEDNESS_MIN` to `ONE_SIDEDNESS_MAX`. */
  oneSidedness: number;
  notes: string | null;
  /** The turn the game ended on, from `LIMITS.turnCountMin` to `LIMITS.turnCountMax`. */
  turnCount: number;
  /** The bracket the table played at, from `LIMITS.bracketMin` to `LIMITS.bracketMax` in steps of `LIMITS.bracketStep`. */
  bracket: number;
};

export type SaveGameResponse = {
  game: GameRecord;
  pod: PodSummary;
  /** The trophies this save earned or raised, pod trophies first. Empty for a replayed save. */
  awards: TrophyAwardEvent[];
};

/**
 * A season's statistics. They are public even for a private pod, while a
 * private pod's game log stays limited to its owner and members.
 */
export type { StatsResponse } from "./stats";

/** One player's statistics over every season. See `computePlayerOverview` in shared/stats.ts. */
export type { PlayerOverview, PlayerRecord } from "./stats";

/** A pod's record over every season. See `computePodOverview` in shared/stats.ts. */
export type { PodOverview } from "./stats";

/** The pod record: counts and fun statistics over every season. Public, like the statistics. */
export type PodOverviewResponse = { overview: import("./stats").PodOverview };

/** The detailed statistics page over every season. See `computePodStatistics` in shared/stats.ts. */
export type { PodStatistics } from "./stats";

/**
 * The detailed statistics page. Public, apart from the figures that name or
 * count the pod's days of play: those are left out for an outsider on a
 * private pod.
 */
export type PodStatisticsResponse = {
  /** The figures for the season on show, or for every season together. */
  statistics: import("./stats").PodStatistics;
  /**
   * The season `statistics` cover: `ALL_SEASONS`, or a season id such as
   * "2027-09". The server names the season it chose when the request named none.
   */
  season: string;
  /** The same figures over every season together: the season strip and the outlines a season's figures are drawn against. */
  allTime: import("./stats").PodStatistics;
};

export type UpdatePlayerRequest = {
  name?: string;
  commanderCardId?: string | null;
  /** A line for the player's page. Null or an empty line removes it. */
  tagline?: string | null;
  /** The accent of the player's page. Null returns to the pod's accent. */
  accent?: PodAccent | null;
};

/** A new deck for a roster name: its commander and, optionally, the player's nickname for it. */
export type SaveDeckRequest = {
  /** A Scryfall card id. */
  commanderCardId: string;
  /** The deck's nickname, such as "Roku goad". Null leaves it nameless. */
  nickname: string | null;
};

/** A change to one of a roster name's decks: only its nickname may change. */
export type UpdateDeckRequest = {
  nickname: string | null;
};

/** A new deck for the signed-in account's profile: its commander, and optionally a nickname and a link. */
export type SaveAccountDeckRequest = {
  /** A Scryfall card id. */
  commanderCardId: string;
  /** The deck's nickname, such as "Roku goad". Null, or blank, leaves it nameless. */
  nickname: string | null;
  /** An http or https address of the deck's list, video or primer. Null, or blank, leaves it without one. */
  link: string | null;
};

/** A change to one of the account's decks: its nickname and its link. The commander is fixed once chosen. */
export type UpdateAccountDeckRequest = {
  nickname: string | null;
  link: string | null;
};

/** The signed-in account's decks, after they were read or changed. */
export type MyDecksResponse = {
  decks: AccountDeck[];
};

/** The trophies an account earned in one pod. */
export type AccountPodTrophies = {
  /** The pod's name, `DisplayName#HashtagName`, which leads to the pod. */
  podName: string;
  awards: TrophyState[];
};

/** The signed-in account's extended statistics: its performance over every pod, and the trophies it earned in each. */
export type MyStatsResponse = {
  /** The record over every pod, counted together. */
  totals: PlayerRecord;
  performance: AccountPerformance;
  /** One entry for each pod where the account earned a trophy, newest pod first. */
  trophies: AccountPodTrophies[];
};

/** The scene of a pod's banner. Any member of the pod, or its owner key, may set it. */
export type UpdatePodBannerRequest = {
  scene: BannerScene;
};

/** The signed-in account's player card. Every part is sent, and all of them are saved together. */
export type UpdateMeRequest = {
  card: PlayerCard;
};

/**
 * Changes to a pod's details, sent by its owner. Only the fields that are
 * present change. An empty tagline removes the tagline. A new name must be
 * free: it becomes the pod's address, and the old one stops working.
 */
export type UpdatePodRequest = {
  name?: string;
  tagline?: string | null;
  isPrivate?: boolean;
  accent?: PodAccent;
  pattern?: PodPattern;
  /** The pod's locality: an IANA time zone name that names a place, such as "Europe/Amsterdam". It is saved as the clock that stands for it (see shared/time-zone.ts). */
  timeZone?: string;
};

export type PodResponse = { pod: PodSummary };
export type PlayerListResponse = { players: PlayerSummary[] };
export type PlayerResponse = { player: PlayerSummary };
export type GameListResponse = {
  games: GameRecord[];
  /**
   * Every commander the pod's games have used, named once each and sorted by
   * name, whatever season or filter the games are shown with. The history's
   * commander filters offer these.
   */
  commanders: CommanderCard[];
};

/**
 * The `season` value that asks for every season at once, in the address and in
 * the API: `?season=all` on a pod's stats and on its game history.
 */
export const ALL_SEASONS = "all";

/** How the game history is asked for. A field that is left out changes nothing. */
export type GameHistoryQuery = {
  /** A season id, or null for every season. The current season when left out. */
  season?: string | null;
  /** Text to find, at most `LIMITS.gameSearch` characters. */
  q?: string;
  /** Only games this player sat down for. */
  playerId?: string;
  /** Only games this player won. */
  winnerId?: string;
  /** Only games the winner played this commander in, by the card's id. */
  winnerCommanderId?: string;
  /** Only games this commander was at the table in, whoever played it, by the card's id. */
  commanderId?: string;
  minTurn?: number;
  maxTurn?: number;
  /** Only games at least this one-sided, from `ONE_SIDEDNESS_MIN` to `ONE_SIDEDNESS_MAX`. */
  minOneSidedness?: number;
  /** Only games at most this one-sided, from `ONE_SIDEDNESS_MIN` to `ONE_SIDEDNESS_MAX`. */
  maxOneSidedness?: number;
  sort?: GameSort;
};
export type AccessResponse = PodAccess;
export type CommanderSearchResponse = { cards: CommanderCard[] };

/** One player's page: everything the pod knows about that name, over every season. */
export type PlayerStatsResponse = { stats: import("./stats").PlayerOverview };

/**
 * One account's public profile, by the two names in its address (`PublicProfileResponse`).
 * It is not attached to any pod: it shows the account over every pod it has a name in.
 */
export type { ProfilePod, PublicProfile, PublicProfileResponse } from "./public-profile";

/** Whether a personal link can still be used to claim a name. */
export type ClaimStatusResponse = {
  player: PlayerSummary;
  /** Someone has already claimed this name. */
  claimed: boolean;
  /** The signed-in visitor is the one who claimed it. */
  claimedByYou: boolean;
};

/** A new personal link for a name. The token is shown once; the API keeps only its hash. */
export type ClaimLinkResponse = {
  player: PlayerSummary;
  claimToken: string;
};

/** An account's membership in a pod. */
export type PodMember = {
  userId: string;
  email: string;
  /** The account's display name. */
  name: string;
  /** The account's ID, or null while it has none. */
  accountId: string | null;
  role: PodRole;
  /** The roster name this account has claimed in the pod, or null. */
  player: PlayerSummary | null;
  /** When the account joined the pod, as an ISO date-time. */
  since: string;
};

export type MemberListResponse = { members: PodMember[] };
export type MemberRoleRequest = { role: PodRole };
export type MemberResponse = { member: PodMember };
/** Adds an account to the pod by the email it signed up with. */
export type AddMemberRequest = {
  email: string;
  role: PodRole;
};

/**
 * Links a roster name to an account by the account's ID, in place of a
 * personal link. Owner only. The name becomes claimed by that account, and the
 * account joins the pod as a member.
 */
export type LinkPlayerByAccountIdRequest = {
  accountId: string;
};

/** One pod of the signed-in visitor: their place in it, its roster and their name's record there. */
export type PodMembership = {
  pod: PodSummary;
  /** The account's role in the pod, or null when it only has a claimed name there. */
  role: PodRole | null;
  /** The roster name this account has claimed in the pod, or null. */
  player: PlayerSummary | null;
  /** The pod's roster, for drawing the pod's banner. Public information, like the standings. */
  players: PlayerSummary[];
  /** The claimed name's record over every season in this pod. Null when the account has no name there. */
  record: PlayerRecord | null;
  /** True when the site's administrator has hidden this pod from the Pods board. */
  hiddenFromBoard: boolean;
};

/** The signed-in visitor's profile: who they are, their character, their record over every pod, and their pods. */
export type MeResponse = {
  user: SessionUser;
  /** The account's display name, hashtag name and ID, or null while it has to choose them. */
  identity: AccountIdentity | null;
  /**
   * Experience over every pod: the trophy points of every roster name this
   * account has claimed, counted the way the trophy room counts them.
   */
  experience: number;
  /** The account's player card: the one it saved, or the default card until it does. */
  card: PlayerCard;
  /** How many trophies the account has earned over every pod, which its player card counts. */
  trophies: number;
  /** The account's record over every pod it has a name in, counted together. */
  totals: PlayerRecord;
  /** The account's record over every pod, season by season and commander by commander. */
  performance: AccountPerformance;
  /** The decks the account keeps on its profile, oldest first. Offered in every pod where it has a name. */
  decks: AccountDeck[];
  /** Newest pod first, whether the account joined it or only claimed a name there. */
  pods: PodMembership[];
  /** True when the account is one of the site's administrators, who may open the Admin page. */
  siteAdmin: boolean;
};

/** The account's player card, after it was saved. */
export type MeCardResponse = {
  card: PlayerCard;
};

/**
 * The signed-in account's display name and hashtag name, sent together. The
 * display name is saved through the sign-in service; the hashtag name and the
 * lowercased ID are saved on the app's own table.
 */
export type UpdateIdentityRequest = {
  displayName: string;
  hashtag: string;
};

/** The account's identity after a change, and the account as the header should now read it. */
export type UpdateIdentityResponse = {
  identity: AccountIdentity;
  user: SessionUser;
};

/** The signed-in account's identity, or null while it still has to choose one. */
export type MyIdentityResponse = {
  identity: AccountIdentity | null;
};

/**
 * Who may see the extended stats on an account's public profile: its record in
 * each pod and its win rate. The player card's own figures (its wins, games
 * and trophies) are always shown, as a pod's standings already show them.
 */
export const STATS_VISIBILITIES = ["everyone", "pods", "private"] as const;

export type StatsVisibility = (typeof STATS_VISIBILITIES)[number];

/** The signed-in account's settings. */
export type AccountSettings = {
  /**
   * Who may open the account's public profile: `everyone`, or `pods`, only
   * the accounts that play in one of its pods.
   */
  profileVisibility: ProfileVisibility;
  /** Whether the public profile lists the pods the account is in, for everyone but the account itself. */
  showPods: boolean;
  /**
   * Who may see the account's extended stats: `everyone`; `pods`, only the
   * accounts that play in one of its pods; or `private`, only the account
   * itself.
   */
  statsVisibility: StatsVisibility;
};

/**
 * Who may open an account's public profile. The account itself may always
 * open it.
 */
export const PROFILE_VISIBILITIES = ["everyone", "pods"] as const;

export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

/** What an account's settings are until the account changes them. */
export const DEFAULT_ACCOUNT_SETTINGS: Readonly<AccountSettings> = {
  profileVisibility: "everyone",
  showPods: true,
  statsVisibility: "everyone",
};

/** The signed-in account's settings. */
export type MySettingsResponse = {
  settings: AccountSettings;
};

/** A change to the signed-in account's settings: all of them, saved together. */
export type UpdateMySettingsRequest = AccountSettings;

/** The account's settings after a change. */
export type UpdateMySettingsResponse = {
  settings: AccountSettings;
};

/** Whether an ID is still free, asked by the sign-up form as the visitor types. */
export type AccountIdCheckResponse = {
  /** The ID as the form would make it, trimmed. */
  accountId: string;
  /** True when no account holds this ID, ignoring case. */
  available: boolean;
};

/** Whether a pod name is still free, asked by the create form and the pod settings as the visitor types. */
export type PodNameCheckResponse = {
  /** The name as the form would make it: trimmed, with its spaces kept as underscores. Null when it is not shaped like a pod name. */
  podName: string | null;
  /** True when the name follows every rule and no pod holds it, ignoring case. */
  available: boolean;
};

/**
 * One of the site's administrators: the accounts that may use the site's
 * administration, which stands apart from any one pod.
 */
export type Administrator = {
  userId: string;
  email: string;
  /** The account's display name. */
  name: string;
  /** The account's ID, such as `Vito#the Powerful`, or null while it still has to choose its names. */
  accountId: string | null;
  /** When the account became an administrator. */
  since: string;
};

/** The site's administration as an administrator sees it: who the administrators are, which one is asking, the site's figures, and whether it is running well. */
export type AdminResponse = {
  /** The administrator who is asking. */
  me: string;
  administrators: Administrator[];
  statistics: AdminStatistics;
  health: AdminHealth;
};

/** An AddAdministratorRequest: the email of the account to appoint. */
export type AddAdministratorRequest = {
  email: string;
};

/** The administrator who was just appointed. */
export type AdministratorResponse = {
  administrator: Administrator;
};

/** A pod as the site's administrator sees it in the list of every pod. */
export type AdminPod = {
  /** The pod's name, which is also its address. */
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  /** True when the pod is hidden from the Pods board. */
  hidden: boolean;
  /** Names on the roster. */
  players: number;
  games: number;
  /** Trophies the pod and its players hold. */
  trophies: number;
  createdAt: string;
  /** The date of the newest game, or null when the pod has none. */
  lastPlayedOn: string | null;
};

/** The pods that match an administrator's search, newest first. */
export type AdminPodsResponse = {
  pods: AdminPod[];
};

/** A SetPodHiddenRequest: whether the pod stands on the Pods board. */
export type SetPodHiddenRequest = {
  hidden: boolean;
};

/** The pod after the administrator hid it or let it back on the board. */
export type AdminPodResponse = {
  pod: AdminPod;
};

/**
 * The announcement the administrator shows on every page. `id` changes with
 * every new announcement, so a browser can keep one it has closed closed
 * without hiding the next.
 */
export type SiteAnnouncement = {
  id: string;
  text: string;
};

/**
 * A font the administrator uploaded, as the pages load it. The file itself
 * is served from `API.siteFont(slot, id)`; `id` changes with every upload,
 * so a browser may keep the file until a new one replaces it.
 */
export type SiteFont = {
  slot: FontSlot;
  format: FontFormat;
  /** The name of the file, as the administrator's computer named it. */
  fileName: string;
  bytes: number;
  /** When it was uploaded. */
  uploadedAt: string;
  /** Changes with every upload, and names the file's address for the browser's cache. */
  id: string;
};

/**
 * What the whole site shares, read by every page: the announcement, what may
 * be chosen, the fonts in use, and (as the other parts of the administration
 * are built) the icons and the seasons that were set up. Public.
 */
export type SiteResponse = {
  announcement: SiteAnnouncement | null;
  /** What pods and accounts may choose: every choice less the switched-off ones. */
  options: SiteOptions;
  /** The uploaded fonts in use, at most one for each slot. The app's own font stands in for a slot that has none. */
  fonts: SiteFont[];
  /** The uploaded pictures standing in for the app's own picture icons. */
  pictures: SitePicture[];
  /** The uploaded pixel icons standing in for the app's own glyphs and card symbols. */
  pixelIcons: SitePixelIcon[];
  /** The seasons the administrator set up, oldest first. A season that is not here has no number and no look. */
  seasons: SeasonLook[];
  /**
   * True when Google sign-in is connected on this server. When false, the
   * sign-in screen offers the preview of Google instead.
   */
  googleSignIn: boolean;
};

/**
 * A change to what the whole site shares. Only the parts that are present
 * change: `announcement` is the new announcement, or null to remove it, and
 * `switches` holds, for each list that is present, every choice to switch
 * off (an empty list offers them all again).
 */
export type UpdateSiteRequest = {
  announcement?: string | null;
  switches?: Partial<SiteSwitches>;
};

/** The site's settings for an administrator. */
export type AdminSiteResponse = {
  announcement: SiteAnnouncement | null;
  switches: SiteSwitches;
  fonts: SiteFont[];
  pictures: SitePicture[];
  pixelIcons: SitePixelIcon[];
  seasons: SeasonLook[];
};

/** The font after it was uploaded, or null for the slot after it was removed. */
export type AdminFontResponse = {
  font: SiteFont | null;
};

/** An uploaded picture standing in for one of the app's picture icons. The file is served from `API.sitePicture(slot, id)`. */
export type SitePicture = {
  slot: PictureIconSlot;
  fileName: string;
  bytes: number;
  /** The picture's size in pixels, as its file declares it. */
  width: number;
  height: number;
  uploadedAt: string;
  /** Changes with every upload, and names the file's address for the browser's cache. */
  id: string;
};

/** An uploaded pixel icon standing in for one of the app's glyphs or card symbols: a 12 by 12 grid of palette names, with a dot for an empty cell. */
export type SitePixelIcon = {
  slot: PixelIconSlot;
  cells: string[][];
  updatedAt: string;
};

/** The picture after it was uploaded, or null for the slot after it was removed. */
export type AdminPictureResponse = {
  picture: SitePicture | null;
};

/** An UploadPixelIconRequest: the grid of the icon. */
export type UploadPixelIconRequest = {
  cells: string[][];
};

/** The pixel icon after it was saved, or null for the slot after it was removed. */
export type AdminPixelIconResponse = {
  icon: SitePixelIcon | null;
};

/**
 * A season the administrator set up: the look that dresses the front door
 * and the Pods board while it runs. Seasons keep the fixed calendar of
 * `shared/season.ts`, which also numbers them; `id` is a season's id, such as
 * "2027-09".
 */
export type SeasonLook = {
  id: string;
  /** The season's number on the calendar: 0 for 2026, then one more for each season since. */
  number: number;
  accent: PodAccent;
  scene: BannerScene;
  updatedAt: string;
};

/** A SetSeasonRequest: a season's number, as the calendar numbers it, and its look. Null removes the season's setup. */
export type SetSeasonRequest = {
  number: number;
  accent: PodAccent;
  scene: BannerScene;
} | null;

/** The season after it was set up, or null after its setup was removed. */
export type AdminSeasonResponse = {
  season: SeasonLook | null;
};

/** How many days the site's recent figures cover. */
export const RECENT_DAYS = 30;

/**
 * A calendar date written as YYYY-MM-DD, a number of days earlier. Dates are
 * compared as text, so the day, month and year keep their two figures.
 */
export function isoDateDaysBefore(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const earlier = new Date(year, month - 1, day - days);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${earlier.getFullYear()}-${two(earlier.getMonth() + 1)}-${two(earlier.getDate())}`;
}

/**
 * What the site holds, counted over every pod. `people` joins the names that
 * belong to one account, so a person with a name in three pods counts once;
 * an unclaimed name counts as a person of its own. `recent` counts the games
 * of the last `RECENT_DAYS` days and the people who sat down for them.
 */
export type SiteCounts = {
  pods: {
    all: number;
    /** With at least `LIMITS.rankedPodGames` recorded games, so they stand on the Pods board. */
    onBoard: number;
    private: number;
    /** Hidden from the Pods board by the site's administrator. */
    hidden: number;
  };
  /** Names on every roster, claimed or not. */
  players: number;
  people: number;
  games: number;
  recent: {
    games: number;
    people: number;
  };
};

/** The site's figures for an administrator: what it holds and every account, beside the recent days. */
export type AdminStatistics = SiteCounts & {
  /** Every account, whether or not it has a name in a pod. */
  accounts: number;
  /** How many days `recent` covers. */
  recentDays: number;
};

/** One request the server kept in its record. Headers, the query string and the body are never kept. */
export type RecordedRequest = {
  /** When the request was answered. */
  at: string;
  method: string;
  /** The path without its query string. */
  path: string;
  status: number;
  /** How long the answer took, in milliseconds. */
  ms: number;
};

/** A request that ended in an error nothing caught. */
export type RecordedError = RecordedRequest & {
  /** The error's message. */
  message: string;
};

/**
 * Whether the site is running well, as the Admin page shows it. The record
 * is held by the running server, so all of it covers the time since the
 * server last started.
 */
export type AdminHealth = {
  /** When the server started. */
  startedAt: string;
  /** For how long the server has been running, in seconds. */
  uptimeSeconds: number;
  /** The facts of the health check at the moment of this answer. */
  checks: {
    api: "ok";
    database: "ok" | "unreachable";
    ai: "configured" | "not configured";
  };
  requests: {
    /** Every request still in the record, which keeps the latest thousand. */
    total: number;
    /** The last hour, by how the request ended. */
    lastHour: {
      /** Answered with a status under 400. */
      answered: number;
      /** Refused with a status from 400 to 499. */
      refused: number;
      /** Failed with a status of 500 or more. */
      failed: number;
    };
    /** The average time of the last hour's requests, in milliseconds, or 0 with none. */
    averageMs: number;
    /** The five slowest requests of the last hour, slowest first. */
    slowest: RecordedRequest[];
  };
  /** The latest errors nothing caught, newest first. */
  errors: RecordedError[];
};

export type ApiErrorCode =
  /** The request body is not valid. `fields` names the problems. */
  | "invalid"
  /** An owner request was made without an owner key or a signed-in owner. */
  | "owner_key_required"
  /** The key sent is neither the pod's owner key nor its invite key. */
  | "not_owner"
  /** The pod is private and the caller may not see its games. */
  | "private_games"
  | "not_found"
  /**
   * The change conflicts with what is already saved, such as a name already on
   * the roster, removing a player who has played games, or a name that someone
   * else has already claimed.
   */
  | "conflict"
  /** Scryfall did not answer, so commanders can't be looked up right now. */
  | "scryfall_unavailable"
  /** The request needs a signed-in visitor. */
  | "sign_in_required"
  /** The visitor is signed in but may not do this. */
  | "not_allowed"
  /**
   * The profile is open only to its own account and, while its owner chose
   * so, to the players in its pods, and the caller is neither.
   */
  | "private_profile"
  /** The personal link for claiming a name is missing or no longer valid. */
  | "invalid_claim_link"
  /**
   * An owner has asked to delete this pod, so it is archived: nothing in it can
   * be changed until an owner cancels the deletion.
   */
  | "pod_pending_deletion"
  /** This pod has been deleted, so nothing in it can be changed. */
  | "pod_deleted"
  /** The server failed on a request. The error stands in the administrator's record. */
  | "server_error";

/**
 * Keys in `fields` are paths into the request body, for example `playedOn`,
 * `players[0].name` or `table[1].commanderCardId`.
 */
export type ApiError = {
  error: string;
  code: ApiErrorCode;
  fields?: Record<string, string>;
};

/**
 * The header that carries a pod's key: the owner key, which owns the pod, or
 * the invite link's key, which only records. Neither is ever put in a URL.
 */
export const OWNER_KEY_HEADER = "x-owner-key";

/**
 * An optional header for saving a game, holding between `LIMITS.idempotencyKeyMin`
 * and `LIMITS.idempotencyKeyMax` letters, digits, hyphens or underscores.
 * When a request is repeated with the same key, for example after a lost
 * connection, the game saved by the first request is returned again (status 200)
 * instead of saving a second copy.
 */
export const IDEMPOTENCY_HEADER = "x-idempotency-key";

/**
 * The header that carries the token from a personal link. Like the owner key,
 * it travels only in this header, never in a request URL or body.
 */
export const CLAIM_TOKEN_HEADER = "x-claim-token";

/**
 * The header the sign-up request carries its hashtag name in. The sign-in
 * service creates the account; the app's own table records the hashtag name
 * with the new account's id before the account is written.
 */
export const ACCOUNT_HASHTAG_HEADER = "x-account-hashtag";

/**
 * Every API path the web app calls. The method decides what a path does.
 * Reading pod details, players, statistics and a player's page is public.
 * A pod is named by its name, `DisplayName#HashtagName`, encoded whole; the
 * API matches it ignoring case.
 */
export const API = {
  /** POST creates a pod; `pod(name)` also answers GET (its details) and, for its owner, PATCH (`UpdatePodRequest`). */
  createPod: () => "/api/pods",
  pod: (name: string) => `/api/pods/${encodeURIComponent(name)}`,
  /** Whether a pod name is free (`PodNameCheckResponse`), asked as a visitor types. Public. */
  podNameCheck: (name: string) => `/api/pod-name?${new URLSearchParams({ name }).toString()}`,
  /** `podBanner(name)` answers PATCH (`UpdatePodBannerRequest`) for any member of the pod or its owner key. */
  podBanner: (name: string) => `${API.pod(name)}/banner`,
  players: (name: string) => `${API.pod(name)}/players`,
  /** `player(name, id)` answers PATCH (`UpdatePlayerRequest`) and DELETE for whoever may record. */
  player: (name: string, playerId: string) => `${API.players(name)}/${encodeURIComponent(playerId)}`,
  /** `playerDecks(name, id)` answers POST (`SaveDeckRequest`) for whoever may record and for the account that claimed the name. */
  playerDecks: (name: string, playerId: string) => `${API.player(name, playerId)}/decks`,
  /** `playerDeck(name, id, deckId)` answers PATCH (`UpdateDeckRequest`) and DELETE, for the same people as `playerDecks`. */
  playerDeck: (name: string, playerId: string, deckId: string) =>
    `${API.playerDecks(name, playerId)}/${encodeURIComponent(deckId)}`,
  /** One player's page over every season (`PlayerStatsResponse`). */
  playerStats: (name: string, playerId: string) => `${API.player(name, playerId)}/stats`,
  /**
   * One account's public profile (`PublicProfileResponse`), by the display name
   * and hashtag name in its address. Public, and not attached to any pod.
   */
  publicProfile: (displayName: string, hashtag: string) =>
    `/api${publicProfilePath(displayName, hashtag)}`,
  access: (name: string) => `${API.pod(name)}/access`,
  /** A season's standings, commanders and pairs; `ALL_SEASONS` asks for every season together. */
  stats: (name: string, seasonId?: string) =>
    `${API.pod(name)}/stats${seasonId ? `?season=${encodeURIComponent(seasonId)}` : ""}`,
  /**
   * The pod record (`PodOverviewResponse`) over every season, or over the
   * season a `seasonId` names. Public, like the statistics.
   */
  overview: (name: string, seasonId?: string | null) =>
    `${API.pod(name)}/overview${seasonId ? `?season=${encodeURIComponent(seasonId)}` : ""}`,
  /**
   * The detailed statistics (`PodStatisticsResponse`) over every season, or
   * over the season a `seasonId` names. Public, apart from the figures that
   * name or count the pod's days of play.
   */
  statistics: (name: string, seasonId?: string | null) =>
    `${API.pod(name)}/statistics${seasonId ? `?season=${encodeURIComponent(seasonId)}` : ""}`,
  /** The game history; see `GameHistoryQuery` for what a request may ask for. */
  games: (name: string, query: GameHistoryQuery = {}) => {
    const params = new URLSearchParams();
    if (query.season) params.set("season", query.season);
    else if (query.season === null) params.set("season", "all");
    if (query.q) params.set("q", query.q);
    if (query.playerId) params.set("player", query.playerId);
    if (query.winnerId) params.set("winner", query.winnerId);
    if (query.winnerCommanderId) params.set("winnerCommander", query.winnerCommanderId);
    if (query.commanderId) params.set("commander", query.commanderId);
    if (query.minTurn !== undefined && query.minTurn !== null) params.set("minTurn", String(query.minTurn));
    if (query.maxTurn !== undefined && query.maxTurn !== null) params.set("maxTurn", String(query.maxTurn));
    if (query.minOneSidedness !== undefined && query.minOneSidedness !== null) {
      params.set("minOneSidedness", String(query.minOneSidedness));
    }
    if (query.maxOneSidedness !== undefined && query.maxOneSidedness !== null) {
      params.set("maxOneSidedness", String(query.maxOneSidedness));
    }
    if (query.sort) params.set("sort", query.sort);
    const text = params.toString();
    return `${API.pod(name)}/games${text ? `?${text}` : ""}`;
  },
  /** The pod's games as a CSV file, for whoever may record. */
  exportCsv: (name: string) => `${API.pod(name)}/export.csv`,
  game: (name: string, gameId: string) => `${API.pod(name)}/games/${encodeURIComponent(gameId)}`,
  commanderSearch: (query: string) => `/api/commanders/search?q=${encodeURIComponent(query)}`,
  /**
   * `claim(name, playerId)` answers GET (`ClaimStatusResponse`) and POST (claim the name for the signed-in
   * visitor) with `CLAIM_TOKEN_HEADER`, the token of a personal link. POST also accepts a pod's key in
   * `OWNER_KEY_HEADER` in its place: whoever holds the invite link may claim an open name.
   */
  claim: (name: string, playerId: string) => `${API.player(name, playerId)}/claim`,
  /** POST makes a new invite link for the pod (`InviteLinkResponse`) and stops the old one. Owner only. */
  inviteLink: (name: string) => `${API.pod(name)}/invite-link`,
  /**
   * POST asks to delete the pod (`PodResponse`): it is archived until an
   * owner cancels or sixty days pass, and deleted at once when the owner who
   * asks is the only one in it. DELETE cancels the deletion and answers the
   * pod as it stands now. Owner only.
   */
  podDeletion: (name: string) => `${API.pod(name)}/deletion`,
  /**
   * POST makes a new personal link for a name (`ClaimLinkResponse`) and replaces any earlier link.
   * DELETE unlinks a claimed name and stops its outstanding link. Owner only.
   */
  claimLink: (name: string, playerId: string) => `${API.player(name, playerId)}/claim-link`,
  /**
   * POST links a name to an account by that account's ID (`LinkPlayerByAccountIdRequest`),
   * in place of a personal link. Owner only. It answers `PlayerResponse`.
   */
  linkAccountId: (name: string, playerId: string) => `${API.player(name, playerId)}/link`,
  /** POST adds the signed-in visitor as an owner of the pod. Needs the owner key. */
  attachOwner: (name: string) => `${API.pod(name)}/owner`,
  /**
   * GET lists members; `member(name, userId)` answers PUT (`MemberRoleRequest`) and DELETE.
   * POST (`AddMemberRequest`) adds an account by its email and answers 201 with `MemberResponse`. Owner only.
   */
  members: (name: string) => `${API.pod(name)}/members`,
  member: (name: string, userId: string) => `${API.members(name)}/${encodeURIComponent(userId)}`,
  /**
   * The signed-in visitor's profile: GET answers `MeResponse`, and PATCH
   * (`UpdateMeRequest`) saves the account's player card and answers `MeCardResponse`.
   */
  me: () => "/api/me",
  /**
   * The signed-in account's identity: GET answers `MyIdentityResponse`, and
   * PATCH (`UpdateIdentityRequest`) changes both names and answers
   * `UpdateIdentityResponse`.
   */
  myIdentity: () => `${API.me()}/identity`,
  /**
   * The signed-in account's settings: GET answers `MySettingsResponse`, and
   * PATCH (`UpdateMySettingsRequest`) changes them and answers
   * `UpdateMySettingsResponse`.
   */
  mySettings: () => `${API.me()}/settings`,
  /**
   * The signed-in account's decks: GET answers `MyDecksResponse`, and POST
   * (`SaveAccountDeckRequest`) adds one and answers 201 with the same.
   */
  myDecks: () => `${API.me()}/decks`,
  /**
   * `myDeck(deckId)` answers PATCH (`UpdateAccountDeckRequest`) and DELETE for
   * one of the signed-in account's own decks.
   */
  myDeck: (deckId: string) => `${API.myDecks()}/${encodeURIComponent(deckId)}`,
  /** The signed-in account's extended statistics (`MyStatsResponse`). */
  myStats: () => `${API.me()}/stats`,
  /** Whether an ID is free, asked by the sign-up form (`AccountIdCheckResponse`). Public. */
  accountIdCheck: (displayName: string, hashtag: string) => {
    const params = new URLSearchParams({ displayName, hashtag });
    return `/api/account-id?${params.toString()}`;
  },
  /** The pod's trophies (`PodTrophiesResponse`). */
  trophies: (name: string) => `${API.pod(name)}/trophies`,
  /**
   * The pod leaderboard (`LeaderboardResponse`); `scope` is "all" or "season".
   * A seasonal board counts the season a `seasonId` names, or the one running now.
   */
  leaderboard: (scope?: "all" | "season", seasonId?: string | null) => {
    const params = new URLSearchParams();
    if (scope) params.set("scope", scope);
    if (scope === "season" && seasonId) params.set("season", seasonId);
    const text = params.toString();
    return `/api/leaderboard${text ? `?${text}` : ""}`;
  },
  /** The site's administration (`AdminResponse`), for an administrator only. */
  admin: () => "/api/admin",
  /** `administrators()` answers POST (`AddAdministratorRequest`) with 201 and `AdministratorResponse`. */
  administrators: () => `${API.admin()}/administrators`,
  /** `administrator(userId)` answers DELETE, which removes the administrator. */
  administrator: (userId: string) => `${API.administrators()}/${encodeURIComponent(userId)}`,
  /** Every pod for the administrator's search (`AdminPodsResponse`); `q` matches part of a pod's name, ignoring case. */
  adminPods: (query?: string) => `/api/admin/pods${query ? `?q=${encodeURIComponent(query)}` : ""}`,
  /** `adminPod(name)` answers PATCH (`SetPodHiddenRequest`) with `AdminPodResponse`. */
  adminPod: (name: string) => `/api/admin/pods/${encodeURIComponent(name)}`,
  /** What the whole site shares (`SiteResponse`). Public. */
  site: () => "/api/site",
  /** The site's settings for an administrator: `adminSite()` answers GET and PATCH (`UpdateSiteRequest`) with `AdminSiteResponse`. */
  adminSite: () => `${API.admin()}/site`,
  /**
   * A font file in use (`slot` is "display" or "body"). Public. `id` is the
   * font's own id from `SiteFont`, so the address changes with every upload
   * and a browser may keep the file.
   */
  siteFont: (slot: string, id: string) => `/api/site/fonts/${encodeURIComponent(slot)}?v=${encodeURIComponent(id)}`,
  /** `adminFont(slot)` answers PUT with the file's bytes as the body (`AdminFontResponse`), and DELETE, which returns to the app's own font. */
  adminFont: (slot: string) => `${API.adminSite()}/fonts/${encodeURIComponent(slot)}`,
  /** A picture standing in for a picture icon (`slot` is one of `PICTURE_ICON_SLOTS`). Public. `id` changes with every upload. */
  sitePicture: (slot: string, id: string) => `/api/site/pictures/${encodeURIComponent(slot)}?v=${encodeURIComponent(id)}`,
  /** `adminPicture(slot)` answers PUT with a PNG file's bytes as the body (`AdminPictureResponse`), and DELETE. */
  adminPicture: (slot: string) => `${API.adminSite()}/pictures/${encodeURIComponent(slot)}`,
  /** `adminPixelIcon(slot)` answers PUT (`UploadPixelIconRequest`) and DELETE with `AdminPixelIconResponse`. */
  adminPixelIcon: (slot: string) => `${API.adminSite()}/pixel-icons/${encodeURIComponent(slot)}`,
  /** `adminSeason(id)` answers PUT (`SetSeasonRequest`) and DELETE with `AdminSeasonResponse`. `id` is a season's id, such as "2027-09". */
  adminSeason: (id: string) => `${API.adminSite()}/seasons/${encodeURIComponent(id)}`,
} as const;
