/**
 * The agreement between the API (server/) and the web app (src/).
 * Both sides import these types, so a change here is caught by both type checks.
 */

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
  artist: string | null;
};

/** The flavor details a game can be tagged with. The full list is still to be decided. */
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
  podName: 60,
  podTagline: 120,
  playerName: 40,
  playersPerPod: 16,
  /** Fewest and most players at one table. */
  tableMin: 2,
  tableMax: 8,
  howWon: 120,
  notes: 500,
  commanderQuery: 100,
  idempotencyKeyMin: 8,
  idempotencyKeyMax: 64,
} as const;

export type PodSummary = {
  /** The pod's address in links, for example "k7m2q9xtp4bn". */
  slug: string;
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  /** Ids of the seasons that have recorded games, newest first. The current season is always included. */
  seasonIds: string[];
};

export type PlayerSummary = {
  id: string;
  name: string;
  /** The commander the player usually plays. */
  commander: CommanderCard | null;
};

export type GamePlayer = {
  playerId: string;
  /** The commander this player used in this game. */
  commander: CommanderCard | null;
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
  flavor: FlavorTag[];
  /** How the game was won, in the recorder's words. */
  howWon: string | null;
  oneSidedness: number | null;
  notes: string | null;
};

/** What the caller may do with a pod. */
export type PodAccess = {
  /** The caller presented the pod's owner key. */
  isOwner: boolean;
  /** False when the pod is private and the caller is not the owner. */
  canViewGames: boolean;
};

export type PlayerInput = {
  name: string;
  /** A Scryfall card id, or null when the player has no commander yet. */
  commanderCardId: string | null;
};

export type CreatePodRequest = {
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  /** Players are only names. Nobody needs an account to be on the roster. */
  players: PlayerInput[];
};

export type CreatePodResponse = {
  pod: PodSummary;
  /**
   * The pod's owner key. It is returned only once, when the pod is created.
   * Whoever presents it can record games and manage the pod.
   */
  ownerToken: string;
};

export type SaveGameRequest = {
  playedOn: string;
  winnerId: string;
  table: { playerId: string; commanderCardId: string | null }[];
  flavor: FlavorTag[];
  howWon: string | null;
  oneSidedness: number | null;
  notes: string | null;
};

export type SaveGameResponse = {
  game: GameRecord;
  pod: PodSummary;
};

/**
 * A season's statistics. They are public even for a private pod, while a
 * private pod's game log stays limited to its owner.
 */
export type { StatsResponse } from "./stats";

export type UpdatePlayerRequest = {
  name?: string;
  commanderCardId?: string | null;
};

/**
 * Changes to a pod's details, sent by its owner. Only the fields that are
 * present change. An empty tagline removes the tagline.
 */
export type UpdatePodRequest = {
  name?: string;
  tagline?: string | null;
  isPrivate?: boolean;
};

export type PodResponse = { pod: PodSummary };
export type PlayerListResponse = { players: PlayerSummary[] };
export type PlayerResponse = { player: PlayerSummary };
export type GameListResponse = { games: GameRecord[] };
export type AccessResponse = PodAccess;
export type CommanderSearchResponse = { cards: CommanderCard[] };

export type ApiErrorCode =
  /** The request body is not valid. `fields` names the problems. */
  | "invalid"
  /** An owner request was made without an owner key. */
  | "owner_key_required"
  /** The owner key does not match the pod. */
  | "not_owner"
  /** The pod is private and the caller may not see its games. */
  | "private_games"
  | "not_found"
  /**
   * The change conflicts with what is already saved, such as a name already on
   * the roster, or removing a player who has played games.
   */
  | "conflict"
  /** Scryfall did not answer, so commanders can't be looked up right now. */
  | "scryfall_unavailable";

/**
 * Keys in `fields` are paths into the request body, for example `playedOn`,
 * `players[0].name` or `table[1].commanderCardId`.
 */
export type ApiError = {
  error: string;
  code: ApiErrorCode;
  fields?: Record<string, string>;
};

/** The header that carries the owner key. It is never put in a URL. */
export const OWNER_KEY_HEADER = "x-owner-key";

/**
 * An optional header for saving a game, holding between `LIMITS.idempotencyKeyMin`
 * and `LIMITS.idempotencyKeyMax` letters, digits, hyphens or underscores.
 * When a request is repeated with the same key, for example after a lost
 * connection, the game saved by the first request is returned again (status 200)
 * instead of saving a second copy.
 */
export const IDEMPOTENCY_HEADER = "x-idempotency-key";

/** Every API path the web app calls. The method decides what a path does. */
export const API = {
  /** POST creates a pod; `pod(slug)` also answers GET (its details) and, for its owner, PATCH (`UpdatePodRequest`). */
  createPod: () => "/api/pods",
  pod: (slug: string) => `/api/pods/${encodeURIComponent(slug)}`,
  players: (slug: string) => `${API.pod(slug)}/players`,
  /** `player(slug, id)` answers PATCH (`UpdatePlayerRequest`) and DELETE for the owner. */
  player: (slug: string, playerId: string) => `${API.players(slug)}/${encodeURIComponent(playerId)}`,
  access: (slug: string) => `${API.pod(slug)}/access`,
  stats: (slug: string, seasonId?: string) =>
    `${API.pod(slug)}/stats${seasonId ? `?season=${encodeURIComponent(seasonId)}` : ""}`,
  games: (slug: string, seasonId?: string) =>
    `${API.pod(slug)}/games${seasonId ? `?season=${encodeURIComponent(seasonId)}` : ""}`,
  game: (slug: string, gameId: string) => `${API.pod(slug)}/games/${encodeURIComponent(gameId)}`,
  commanderSearch: (query: string) => `/api/commanders/search?q=${encodeURIComponent(query)}`,
} as const;
