/**
 * The web app's only door to the API. Plain fetch, same-origin `/api` paths from
 * `shared/api.ts`, JSON in and out. Failures arrive as `ApiRequestError` so a
 * screen can keep the API's error code and its per-field messages.
 */
import {
  API,
  IDEMPOTENCY_HEADER,
  OWNER_KEY_HEADER,
  type ApiError,
  type ApiErrorCode,
  type CommanderCard,
  type CommanderSearchResponse,
  type CreatePodRequest,
  type CreatePodResponse,
  type GameListResponse,
  type PlayerInput,
  type PlayerListResponse,
  type PlayerResponse,
  type PodAccess,
  type PodResponse,
  type SaveGameRequest,
  type SaveGameResponse,
  type UpdatePlayerRequest,
  type UpdatePodRequest,
} from "@shared/api";
import type { StatsResponse } from "@shared/stats";

/** The API's own codes plus the two ways a request can fail before it reaches the API. */
export type RequestFailureCode = ApiErrorCode | "network" | "unexpected";

export const NETWORK_ERROR_MESSAGE =
  "Could not reach the server. Check your connection, then try again.";

const FALLBACK_MESSAGES: Record<RequestFailureCode, string> = {
  invalid: "Some details need fixing before this can be saved.",
  owner_key_required: "This pod needs its owner link. Open the link you saved when you made the pod.",
  not_owner: "That owner link does not match this pod. Open the link you saved when you made the pod.",
  private_games: "Only this pod's owner can see its games.",
  not_found: "There is no pod at this address.",
  conflict: "That change conflicts with what is already saved.",
  scryfall_unavailable: "Commander search is unavailable right now. Scryfall did not answer.",
  network: NETWORK_ERROR_MESSAGE,
  unexpected: "The server returned something unexpected. Try again.",
};

export class ApiRequestError extends Error {
  readonly code: RequestFailureCode;
  /** Problems named by the API, keyed by its request-body paths. */
  readonly fields: Record<string, string>;
  readonly status: number | null;

  constructor(
    message: string,
    options: { code: RequestFailureCode; fields?: Record<string, string>; status?: number | null },
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.code = options.code;
    this.fields = options.fields ?? {};
    this.status = options.status ?? null;
  }
}

/** True when an error came from this module rather than from code inside a component. */
export function isApiRequestError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError;
}

/** What a person should read for any error a screen catches. */
export function messageForError(error: unknown): string {
  if (isApiRequestError(error)) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return FALLBACK_MESSAGES.unexpected;
}

function isApiError(value: unknown): value is ApiError {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { error?: unknown; code?: unknown };
  return typeof candidate.error === "string" && typeof candidate.code === "string";
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Sent in the owner header, never in the URL or the body. */
  ownerKey?: string | null;
  /** Sent only when a POST may be retried; the API returns the first save for the same key. */
  idempotencyKey?: string | null;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.ownerKey) headers[OWNER_KEY_HEADER] = options.ownerKey;
  if (options.idempotencyKey) headers[IDEMPOTENCY_HEADER] = options.idempotencyKey;

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE, { code: "network" });
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text.trim()) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const apiError = isApiError(payload) ? payload : null;
    const code: RequestFailureCode = apiError?.code ?? "unexpected";
    const apiMessage = apiError?.error?.trim();
    // The API names the header for a missing key; a person needs the owner link instead.
    const message =
      code === "owner_key_required" ? FALLBACK_MESSAGES[code] : apiMessage || FALLBACK_MESSAGES[code];
    throw new ApiRequestError(message, {
      code,
      fields: apiError?.fields,
      status: response.status,
    });
  }

  return payload as T;
}

/** Everything the screens ask the API for. */
export const api = {
  getPod(slug: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodResponse> {
    return request<PodResponse>(API.pod(slug), { ownerKey, signal });
  },

  getPlayers(slug: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PlayerListResponse> {
    return request<PlayerListResponse>(API.players(slug), { ownerKey, signal });
  },

  getAccess(slug: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodAccess> {
    return request<PodAccess>(API.access(slug), { ownerKey, signal });
  },

  getStats(slug: string, seasonId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<StatsResponse> {
    return request<StatsResponse>(API.stats(slug, seasonId), { ownerKey, signal });
  },

  getGames(slug: string, seasonId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<GameListResponse> {
    return request<GameListResponse>(API.games(slug, seasonId), { ownerKey, signal });
  },

  createPod(body: CreatePodRequest, signal?: AbortSignal): Promise<CreatePodResponse> {
    return request<CreatePodResponse>(API.createPod(), { method: "POST", body, signal });
  },

  updatePod(
    slug: string,
    body: UpdatePodRequest,
    ownerKey: string,
    signal?: AbortSignal,
  ): Promise<PodResponse> {
    return request<PodResponse>(API.pod(slug), { method: "PATCH", body, ownerKey, signal });
  },

  saveGame(
    slug: string,
    body: SaveGameRequest,
    ownerKey: string,
    options: { idempotencyKey?: string | null; signal?: AbortSignal } = {},
  ): Promise<SaveGameResponse> {
    return request<SaveGameResponse>(API.games(slug), {
      method: "POST",
      body,
      ownerKey,
      idempotencyKey: options.idempotencyKey,
      signal: options.signal,
    });
  },

  updateGame(
    slug: string,
    gameId: string,
    body: SaveGameRequest,
    ownerKey: string,
    signal?: AbortSignal,
  ): Promise<SaveGameResponse> {
    return request<SaveGameResponse>(API.game(slug, gameId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** The contract names no response body for a delete; whatever comes back is ignored. */
  async deleteGame(slug: string, gameId: string, ownerKey: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.game(slug, gameId), { method: "DELETE", ownerKey, signal });
  },

  addPlayer(slug: string, body: PlayerInput, ownerKey: string, signal?: AbortSignal): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.players(slug), {
      method: "POST",
      body,
      ownerKey,
      signal,
    });
  },

  updatePlayer(
    slug: string,
    playerId: string,
    body: UpdatePlayerRequest,
    ownerKey: string,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.player(slug, playerId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** The contract names no response body for a player delete; whatever comes back is ignored. */
  async deletePlayer(slug: string, playerId: string, ownerKey: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.player(slug, playerId), { method: "DELETE", ownerKey, signal });
  },

  searchCommanders(query: string, signal?: AbortSignal): Promise<CommanderCard[]> {
    return request<CommanderSearchResponse>(API.commanderSearch(query), { signal }).then(
      (response) => response.cards,
    );
  },
};
