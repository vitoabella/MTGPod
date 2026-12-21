/**
 * The web app's only door to the API. Plain fetch, same-origin `/api` paths from
 * `shared/api.ts`, JSON in and out. Failures arrive as `ApiRequestError` so a
 * screen can keep the API's error code and its per-field messages.
 */
import {
  API,
  CLAIM_TOKEN_HEADER,
  IDEMPOTENCY_HEADER,
  OWNER_KEY_HEADER,
  type AccountIdCheckResponse,
  type AccountSettings,
  type AddAdministratorRequest,
  type AdminFontResponse,
  type AdminPictureResponse,
  type AdminPixelIconResponse,
  type AdminPod,
  type AdminPodResponse,
  type AdminPodsResponse,
  type AdminResponse,
  type AdminSeasonResponse,
  type AdminSiteResponse,
  type AdministratorResponse,
  type ApiError,
  type ApiErrorCode,
  type AddMemberRequest,
  type BannerScene,
  type ClaimLinkResponse,
  type ClaimStatusResponse,
  type CommanderCard,
  type CommanderSearchResponse,
  type CreatePodRequest,
  type CreatePodResponse,
  type GameListResponse,
  type GameHistoryQuery,
  type InviteLinkResponse,
  type LeaderboardResponse,
  type LinkPlayerByAccountIdRequest,
  type MeCardResponse,
  type MeResponse,
  type MemberListResponse,
  type MemberResponse,
  type MemberRoleRequest,
  type MyDecksResponse,
  type MyIdentityResponse,
  type MySettingsResponse,
  type MyStatsResponse,
  type PlayerCard,
  type PlayerInput,
  type PlayerListResponse,
  type PlayerResponse,
  type PlayerStatsResponse,
  type PodAccess,
  type PodNameCheckResponse,
  type PodOverviewResponse,
  type PodResponse,
  type PodRole,
  type PodSkin,
  type PodStatisticsResponse,
  type PodTrophiesResponse,
  type PublicProfileResponse,
  type SaveAccountDeckRequest,
  type SaveDeckRequest,
  type SaveGameRequest,
  type SaveGameResponse,
  type SetPodHiddenRequest,
  type SetSeasonRequest,
  type SiteResponse,
  type UpdateAccountDeckRequest,
  type UpdateDeckRequest,
  type UpdateMySettingsRequest,
  type UpdateSiteRequest,
  type UploadPixelIconRequest,
  type UpdateMySettingsResponse,
  type UpdatePlayerRequest,
  type UpdateIdentityRequest,
  type UpdateIdentityResponse,
  type UpdateMeRequest,
  type UpdatePodBannerRequest,
  type UpdatePodRequest,
} from "@shared/api";
import type { StatsResponse } from "@shared/stats";
import type { FontSlot, PictureIconSlot, PixelIconSlot } from "@shared/site";

/** The API's own codes plus the two ways a request can fail before it reaches the API. */
export type RequestFailureCode = ApiErrorCode | "network" | "unexpected";

export const NETWORK_ERROR_MESSAGE =
  "Could not reach the server. Check your connection, then try again.";

const FALLBACK_MESSAGES: Record<RequestFailureCode, string> = {
  invalid: "Some details need fixing before this can be saved.",
  owner_key_required: "Open the pod's invite link or owner link, or sign in to an account that may record here.",
  not_owner: "You are not an owner of this pod.",
  private_games: "Only this pod's owner and members can see its games.",
  not_found: "There is no pod at this address.",
  conflict: "That change conflicts with what is already saved.",
  scryfall_unavailable: "Commander search is unavailable right now. Scryfall did not answer.",
  sign_in_required: "Sign in to do that.",
  not_allowed: "Your account is not allowed to do that in this pod.",
  private_profile: "This profile is open only to its account and to the players in its pods.",
  invalid_claim_link: "This personal link is missing or no longer valid.",
  pod_pending_deletion: "This pod is pending deletion, so nothing in it can be changed until an owner cancels the deletion.",
  pod_deleted: "This pod has been deleted, so nothing in it can be changed.",
  server_error: "The server failed on that request. Try again.",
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
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Sent in the owner header, never in the URL or the body. */
  ownerKey?: string | null;
  /** Sent only when a POST may be retried; the API returns the first save for the same key. */
  idempotencyKey?: string | null;
  /** The token from a personal link, sent only in this header. */
  claimToken?: string | null;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.ownerKey) headers[OWNER_KEY_HEADER] = options.ownerKey;
  if (options.idempotencyKey) headers[IDEMPOTENCY_HEADER] = options.idempotencyKey;
  if (options.claimToken) headers[CLAIM_TOKEN_HEADER] = options.claimToken;

  let response: Response;
  try {
    // "same-origin" is the fetch option that sends the session cookie, not a secret.
    response = await fetch(path, { // nosemgrep: hardcoded-secret-in-source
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

  return interpret<T>(response);
}

/**
 * A request whose body is a file's bytes rather than JSON, such as a font
 * upload. The answer is still JSON, and a refusal still arrives as
 * `ApiRequestError`.
 */
async function requestBytes<T>(
  path: string,
  options: { method: "PUT" | "DELETE"; body?: ArrayBuffer; contentType: string; signal?: AbortSignal },
): Promise<T> {
  let response: Response;
  try {
    // "same-origin" is the fetch option that sends the session cookie, not a secret.
    response = await fetch(path, { // nosemgrep: hardcoded-secret-in-source
      method: options.method,
      headers: { accept: "application/json", "content-type": options.contentType },
      body: options.body,
      signal: options.signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE, { code: "network" });
  }

  return interpret<T>(response);
}

/** Reads an answer: its JSON, or a refusal shaped like every other API refusal. */
async function interpret<T>(response: Response): Promise<T> {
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

export type CsvDownload = {
  blob: Blob;
  filename: string;
};

/** A CSV download. Errors are shaped like every other API refusal. */
async function requestCsv(
  path: string,
  fallbackFilename: string,
  ownerKey?: string | null,
  signal?: AbortSignal,
): Promise<CsvDownload> {
  const headers: Record<string, string> = { accept: "text/csv" };
  if (ownerKey) headers[OWNER_KEY_HEADER] = ownerKey;

  let response: Response;
  try {
    // "same-origin" is the fetch option that sends the session cookie, not a secret.
    response = await fetch(path, { // nosemgrep: hardcoded-secret-in-source
      headers,
      signal,
      credentials: "same-origin",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError(NETWORK_ERROR_MESSAGE, { code: "network" });
  }

  if (!response.ok) {
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text.trim() ? (JSON.parse(text) as unknown) : null;
    } catch {
      payload = null;
    }
    const apiError = isApiError(payload) ? payload : null;
    const code: RequestFailureCode = apiError?.code ?? "unexpected";
    const message =
      code === "owner_key_required"
        ? FALLBACK_MESSAGES[code]
        : apiError?.error?.trim() || FALLBACK_MESSAGES[code];
    throw new ApiRequestError(message, {
      code,
      fields: apiError?.fields,
      status: response.status,
    });
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(disposition);
  let filename = fallbackFilename;
  if (match?.[1]) {
    try {
      filename = decodeURIComponent(match[1].replace(/"/g, "").trim());
    } catch {
      filename = fallbackFilename;
    }
  }

  return { blob: await response.blob(), filename };
}

/** Everything the screens ask the API for. */
export const api = {
  getPod(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodResponse> {
    return request<PodResponse>(API.pod(podName), { ownerKey, signal });
  },

  getPlayers(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PlayerListResponse> {
    return request<PlayerListResponse>(API.players(podName), { ownerKey, signal });
  },

  getAccess(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodAccess> {
    return request<PodAccess>(API.access(podName), { ownerKey, signal });
  },

  getStats(podName: string, seasonId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<StatsResponse> {
    return request<StatsResponse>(API.stats(podName, seasonId), { ownerKey, signal });
  },

  /**
   * The pod's own record over every season, or over the season a `seasonId`
   * names. Public, like its statistics.
   */
  getPodOverview(podName: string, seasonId?: string | null, signal?: AbortSignal): Promise<PodOverviewResponse> {
    return request<PodOverviewResponse>(API.overview(podName, seasonId), { signal });
  },

  /**
   * The detailed statistics over every season, or over the season a `seasonId`
   * names (`ALL_SEASONS` asks for every season). Public, apart from the dates
   * for an outsider on a private pod. The answer names the season it covers.
   */
  getStatistics(
    podName: string,
    seasonId?: string | null,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PodStatisticsResponse> {
    return request<PodStatisticsResponse>(API.statistics(podName, seasonId), { ownerKey, signal });
  },

  getGames(
    podName: string,
    query: GameHistoryQuery = {},
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<GameListResponse> {
    return request<GameListResponse>(API.games(podName, query), { ownerKey, signal });
  },

  /** The pod's games as a downloadable CSV, for whoever may record. */
  exportGamesCsv(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<CsvDownload> {
    return requestCsv(API.exportCsv(podName), `${podName}-games.csv`, ownerKey, signal);
  },

  /** One player's page over every season. Public, like the pod's statistics. */
  getPlayerStats(podName: string, playerId: string, signal?: AbortSignal): Promise<PlayerStatsResponse> {
    return request<PlayerStatsResponse>(API.playerStats(podName, playerId), { signal });
  },

  /** One account's public profile, over every pod it has a name in. Public, and not attached to a pod. */
  getPublicProfile(displayName: string, hashtag: string, signal?: AbortSignal): Promise<PublicProfileResponse> {
    return request<PublicProfileResponse>(API.publicProfile(displayName, hashtag), { signal });
  },

  createPod(body: CreatePodRequest, signal?: AbortSignal): Promise<CreatePodResponse> {
    return request<CreatePodResponse>(API.createPod(), { method: "POST", body, signal });
  },

  updatePod(
    podName: string,
    body: UpdatePodRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PodResponse> {
    return request<PodResponse>(API.pod(podName), { method: "PATCH", body, ownerKey, signal });
  },

  /** The pod's accent and background, for its settings page. */
  updatePodSkin(
    podName: string,
    skin: PodSkin,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PodResponse> {
    return request<PodResponse>(API.pod(podName), {
      method: "PATCH",
      body: { accent: skin.accent, pattern: skin.pattern } satisfies UpdatePodRequest,
      ownerKey,
      signal,
    });
  },

  saveGame(
    podName: string,
    body: SaveGameRequest,
    ownerKey?: string | null,
    options: { idempotencyKey?: string | null; signal?: AbortSignal } = {},
  ): Promise<SaveGameResponse> {
    return request<SaveGameResponse>(API.games(podName), {
      method: "POST",
      body,
      ownerKey,
      idempotencyKey: options.idempotencyKey,
      signal: options.signal,
    });
  },

  updateGame(
    podName: string,
    gameId: string,
    body: SaveGameRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<SaveGameResponse> {
    return request<SaveGameResponse>(API.game(podName, gameId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** The contract names no response body for a delete; whatever comes back is ignored. */
  async deleteGame(podName: string, gameId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.game(podName, gameId), { method: "DELETE", ownerKey, signal });
  },

  addPlayer(
    podName: string,
    body: PlayerInput,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.players(podName), {
      method: "POST",
      body,
      ownerKey,
      signal,
    });
  },

  updatePlayer(
    podName: string,
    playerId: string,
    body: UpdatePlayerRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.player(podName, playerId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** The line and accent of a claimed name's player page. The account that claimed the name needs no owner key. */
  updatePlayerPage(
    podName: string,
    playerId: string,
    body: Pick<UpdatePlayerRequest, "tagline" | "accent">,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.player(podName, playerId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** The contract names no response body for a player delete; whatever comes back is ignored. */
  async deletePlayer(podName: string, playerId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.player(podName, playerId), { method: "DELETE", ownerKey, signal });
  },

  /**
   * Adds a deck to a roster name. Whoever may record may do this with the pod's
   * key; the account that claimed the name needs no key for its own decks.
   */
  addDeck(
    podName: string,
    playerId: string,
    body: SaveDeckRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.playerDecks(podName, playerId), {
      method: "POST",
      body,
      ownerKey,
      signal,
    });
  },

  /** Changes a deck's nickname, for the same people as `addDeck`. */
  renameDeck(
    podName: string,
    playerId: string,
    deckId: string,
    body: UpdateDeckRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.playerDeck(podName, playerId, deckId), {
      method: "PATCH",
      body,
      ownerKey,
      signal,
    });
  },

  /** Removes a deck, for the same people as `addDeck`. */
  async deleteDeck(
    podName: string,
    playerId: string,
    deckId: string,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<void> {
    await request<unknown>(API.playerDeck(podName, playerId, deckId), { method: "DELETE", ownerKey, signal });
  },

  searchCommanders(query: string, signal?: AbortSignal): Promise<CommanderCard[]> {
    return request<CommanderSearchResponse>(API.commanderSearch(query), { signal }).then(
      (response) => response.cards,
    );
  },

  /** Whether a personal link can still be used, and whose name it is. */
  getClaimStatus(
    podName: string,
    playerId: string,
    claimToken: string,
    signal?: AbortSignal,
  ): Promise<ClaimStatusResponse> {
    return request<ClaimStatusResponse>(API.claim(podName, playerId), { claimToken, signal });
  },

  /** Claims the name for the signed-in visitor. The personal link supplies the claim token. */
  async claimPlayer(podName: string, playerId: string, claimToken: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.claim(podName, playerId), { method: "POST", claimToken, signal });
  },

  /**
   * Claims an open roster name for the signed-in visitor, with the key of the
   * pod's invite link (or its owner key) in place of a personal link. Answers
   * the name as it stands now.
   */
  claimPlayerWithKey(
    podName: string,
    playerId: string,
    ownerKey: string | null | undefined,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.claim(podName, playerId), { method: "POST", ownerKey, signal });
  },

  /** Owner only. Makes a new invite link for the pod; its key is returned once and stops the old link. */
  makeInviteLink(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<InviteLinkResponse> {
    return request<InviteLinkResponse>(API.inviteLink(podName), { method: "POST", ownerKey, signal });
  },

  /** Owner only. Asks to delete the pod: it is archived until an owner cancels or sixty days pass, and deleted at once when this owner is the only one in it. */
  requestPodDeletion(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodResponse> {
    return request<PodResponse>(API.podDeletion(podName), { method: "POST", ownerKey, signal });
  },

  /** Owner only. Cancels the pod's deletion, so the pod can be changed and recorded in again. */
  cancelPodDeletion(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodResponse> {
    return request<PodResponse>(API.podDeletion(podName), { method: "DELETE", ownerKey, signal });
  },

  /** Owner only. Makes a new personal link; the token is returned once. */
  createClaimLink(
    podName: string,
    playerId: string,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<ClaimLinkResponse> {
    return request<ClaimLinkResponse>(API.claimLink(podName, playerId), {
      method: "POST",
      ownerKey,
      signal,
    });
  },

  /** Owner only. Unlinks the claimed name from its account. */
  async deleteClaimLink(podName: string, playerId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.claimLink(podName, playerId), { method: "DELETE", ownerKey, signal });
  },

  /**
   * Owner only. Links a roster name to an account by that account's ID, in
   * place of a personal link. The name becomes claimed, and the account joins
   * the pod as a member.
   */
  linkPlayerByAccountId(
    podName: string,
    playerId: string,
    accountId: string,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PlayerResponse> {
    return request<PlayerResponse>(API.linkAccountId(podName, playerId), {
      method: "POST",
      body: { accountId } satisfies LinkPlayerByAccountIdRequest,
      ownerKey,
      signal,
    });
  },

  /** Adds the signed-in visitor as an owner. Needs the pod's owner key. */
  async attachOwner(podName: string, ownerKey: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.attachOwner(podName), { method: "POST", ownerKey, signal });
  },

  getMembers(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<MemberListResponse> {
    return request<MemberListResponse>(API.members(podName), { ownerKey, signal });
  },

  /** Owner only. Adds an account by the email it signed up with. */
  addMember(
    podName: string,
    body: AddMemberRequest,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<MemberResponse> {
    return request<MemberResponse>(API.members(podName), {
      method: "POST",
      body,
      ownerKey,
      signal,
    });
  },

  /** Owner only. The members list is reloaded after a role change. */
  async updateMemberRole(
    podName: string,
    userId: string,
    role: PodRole,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<void> {
    const body: MemberRoleRequest = { role };
    await request<unknown>(API.member(podName, userId), { method: "PUT", body, ownerKey, signal });
  },

  /** Owner only. The contract names no response body. */
  async removeMember(podName: string, userId: string, ownerKey?: string | null, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.member(podName, userId), { method: "DELETE", ownerKey, signal });
  },

  /** The signed-in visitor's profile: their character, their record and their pods. Uses the session cookie. */
  getMe(signal?: AbortSignal): Promise<MeResponse> {
    return request<MeResponse>(API.me(), { signal });
  },

  /** Sets the signed-in visitor's own player card. Nobody else's may be set from here. */
  updateMyCard(card: PlayerCard, signal?: AbortSignal): Promise<MeCardResponse> {
    return request<MeCardResponse>(API.me(), { method: "PATCH", body: { card } satisfies UpdateMeRequest, signal });
  },

  /** The signed-in account's extended statistics over every pod: performance by season and commander, and its trophies. */
  getMyStats(signal?: AbortSignal): Promise<MyStatsResponse> {
    return request<MyStatsResponse>(API.myStats(), { signal });
  },

  /** The signed-in account's decks, kept on its profile and offered in every pod. */
  getMyDecks(signal?: AbortSignal): Promise<MyDecksResponse> {
    return request<MyDecksResponse>(API.myDecks(), { signal });
  },

  /** Adds a deck to the signed-in account's profile. */
  addMyDeck(body: SaveAccountDeckRequest, signal?: AbortSignal): Promise<MyDecksResponse> {
    return request<MyDecksResponse>(API.myDecks(), { method: "POST", body, signal });
  },

  /** Changes a deck's nickname and link. Its commander is fixed once chosen. */
  updateMyDeck(deckId: string, body: UpdateAccountDeckRequest, signal?: AbortSignal): Promise<MyDecksResponse> {
    return request<MyDecksResponse>(API.myDeck(deckId), { method: "PATCH", body, signal });
  },

  /** Removes a deck from the signed-in account's profile. */
  async deleteMyDeck(deckId: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.myDeck(deckId), { method: "DELETE", signal });
  },

  /** The signed-in account's names, or null while it still has to choose them. */
  getMyIdentity(signal?: AbortSignal): Promise<MyIdentityResponse> {
    return request<MyIdentityResponse>(API.myIdentity(), { signal });
  },

  /** Changes the display name and hashtag name together. A taken ID changes nothing. */
  updateMyIdentity(
    displayName: string,
    hashtag: string,
    signal?: AbortSignal,
  ): Promise<UpdateIdentityResponse> {
    return request<UpdateIdentityResponse>(API.myIdentity(), {
      method: "PATCH",
      body: { displayName, hashtag } satisfies UpdateIdentityRequest,
      signal,
    });
  },

  /** The signed-in account's settings, with the default for any it has not changed. */
  getMySettings(signal?: AbortSignal): Promise<MySettingsResponse> {
    return request<MySettingsResponse>(API.mySettings(), { signal });
  },

  /** Saves the signed-in account's settings together: who may open its profile, whether it lists its pods, and who sees its extended stats. */
  async updateMySettings(settings: AccountSettings, signal?: AbortSignal): Promise<AccountSettings> {
    const answer = await request<UpdateMySettingsResponse>(API.mySettings(), {
      method: "PATCH",
      body: settings satisfies UpdateMySettingsRequest,
      signal,
    });
    return answer.settings;
  },

  /** Whether an account ID is free, asked by the sign-up form as the visitor types. */
  checkAccountId(displayName: string, hashtag: string, signal?: AbortSignal): Promise<AccountIdCheckResponse> {
    return request<AccountIdCheckResponse>(API.accountIdCheck(displayName, hashtag), { signal });
  },

  /** Sets the scene of a pod's banner. Any member of the pod may; the owner key also works. */
  updatePodBanner(
    podName: string,
    scene: BannerScene,
    ownerKey?: string | null,
    signal?: AbortSignal,
  ): Promise<PodResponse> {
    return request<PodResponse>(API.podBanner(podName), {
      method: "PATCH",
      body: { scene } satisfies UpdatePodBannerRequest,
      ownerKey,
      signal,
    });
  },

  /** The pod's trophies. Public, like its statistics. */
  getTrophies(podName: string, ownerKey?: string | null, signal?: AbortSignal): Promise<PodTrophiesResponse> {
    return request<PodTrophiesResponse>(API.trophies(podName), { ownerKey, signal });
  },

  /** Whether a pod name is free, asked by the create form and the pod settings as the visitor types. */
  checkPodName(name: string, signal?: AbortSignal): Promise<PodNameCheckResponse> {
    return request<PodNameCheckResponse>(API.podNameCheck(name), { signal });
  },

  /**
   * The pod leaderboard. Public. A seasonal board counts the season a
   * `seasonId` names, or the one running now.
   */
  getLeaderboard(
    scope: "all" | "season",
    seasonId?: string | null,
    signal?: AbortSignal,
  ): Promise<LeaderboardResponse> {
    return request<LeaderboardResponse>(API.leaderboard(scope, seasonId), { signal });
  },

  /** The site's administration: who its administrators are. For an administrator only. */
  getAdmin(signal?: AbortSignal): Promise<AdminResponse> {
    return request<AdminResponse>(API.admin(), { signal });
  },

  /** Appoints an account as a site administrator, by the email it signed up with. */
  addAdministrator(body: AddAdministratorRequest, signal?: AbortSignal): Promise<AdministratorResponse> {
    return request<AdministratorResponse>(API.administrators(), { method: "POST", body, signal });
  },

  /** The contract names no response body for a delete; whatever comes back is ignored. */
  async removeAdministrator(userId: string, signal?: AbortSignal): Promise<void> {
    await request<unknown>(API.administrator(userId), { method: "DELETE", signal });
  },

  /** Every pod for the administrator's search, newest first. `query` matches a pod's name or its address. */
  getAdminPods(query: string, signal?: AbortSignal): Promise<AdminPodsResponse> {
    return request<AdminPodsResponse>(API.adminPods(query.trim() || undefined), { signal });
  },

  /** Hides a pod from the Pods board, or lets it back. Answers the pod as it stands now. */
  async setPodHidden(podName: string, hidden: boolean, signal?: AbortSignal): Promise<AdminPod> {
    const answer = await request<AdminPodResponse>(API.adminPod(podName), {
      method: "PATCH",
      body: { hidden } satisfies SetPodHiddenRequest,
      signal,
    });
    return answer.pod;
  },

  /** What the whole site shares: the announcement and what may be chosen. Public. */
  getSite(signal?: AbortSignal): Promise<SiteResponse> {
    return request<SiteResponse>(API.site(), { signal });
  },

  /** The site's settings for an administrator: the announcement and the choices that are switched off. */
  getAdminSite(signal?: AbortSignal): Promise<AdminSiteResponse> {
    return request<AdminSiteResponse>(API.adminSite(), { signal });
  },

  /**
   * Changes what the whole site shares. Only the parts that are present
   * change: the announcement (null removes it) and, by list, the choices that
   * are switched off (an empty list offers them all again).
   */
  updateSite(change: UpdateSiteRequest, signal?: AbortSignal): Promise<AdminSiteResponse> {
    return request<AdminSiteResponse>(API.adminSite(), { method: "PATCH", body: change, signal });
  },

  /** Sets the announcement shown on every page, or removes it with null. Answers the site's settings as they now stand. */
  updateAnnouncement(announcement: string | null, signal?: AbortSignal): Promise<AdminSiteResponse> {
    return this.updateSite({ announcement }, signal);
  },

  /** Uploads a font file for one of the two text fonts, replacing the one there. The file's bytes are the body. */
  uploadFont(slot: FontSlot, file: Blob, fileName: string, signal?: AbortSignal): Promise<AdminFontResponse> {
    return file.arrayBuffer().then((body) =>
      requestBytes<AdminFontResponse>(`${API.adminFont(slot)}?name=${encodeURIComponent(fileName)}`, {
        method: "PUT",
        body,
        contentType: "application/octet-stream",
        signal,
      }),
    );
  },

  /** Removes an uploaded font, so the app's own font stands in again. The contract names no response body. */
  async removeFont(slot: FontSlot, signal?: AbortSignal): Promise<void> {
    await requestBytes<unknown>(API.adminFont(slot), { method: "DELETE", contentType: "application/json", signal });
  },

  /** Uploads a PNG picture in place of one of the app's picture icons. The file's bytes are the body. */
  uploadPicture(slot: PictureIconSlot, file: Blob, fileName: string, signal?: AbortSignal): Promise<AdminPictureResponse> {
    return file.arrayBuffer().then((body) =>
      requestBytes<AdminPictureResponse>(`${API.adminPicture(slot)}?name=${encodeURIComponent(fileName)}`, {
        method: "PUT",
        body,
        contentType: "image/png",
        signal,
      }),
    );
  },

  /** Removes an uploaded picture, so the app's own picture stands in again. The contract names no response body. */
  async removePicture(slot: PictureIconSlot, signal?: AbortSignal): Promise<void> {
    await requestBytes<unknown>(API.adminPicture(slot), { method: "DELETE", contentType: "application/json", signal });
  },

  /** Saves a pixel icon in place of one of the app's glyphs or card symbols: a 12 by 12 grid of palette names. */
  savePixelIcon(slot: PixelIconSlot, cells: string[][], signal?: AbortSignal): Promise<AdminPixelIconResponse> {
    return request<AdminPixelIconResponse>(API.adminPixelIcon(slot), {
      method: "PUT",
      body: { cells } satisfies UploadPixelIconRequest,
      signal,
    });
  },

  /** Removes an uploaded pixel icon, so the app's own stands in again. The contract names no response body. */
  async removePixelIcon(slot: PixelIconSlot, signal?: AbortSignal): Promise<void> {
    await requestBytes<unknown>(API.adminPixelIcon(slot), { method: "DELETE", contentType: "application/json", signal });
  },

  /** Sets up a season with its number and its look, or removes its setup with null. */
  setSeason(id: string, setup: SetSeasonRequest, signal?: AbortSignal): Promise<AdminSeasonResponse> {
    return request<AdminSeasonResponse>(API.adminSeason(id), { method: "PUT", body: setup, signal });
  },
};
