import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import {
  ALL_SEASONS,
  OWNER_KEY_HEADER,
  type ApiError,
  type ApiErrorCode,
  type PodAccess,
  type PodRole,
  type SessionUser,
} from "../../shared/api";
import { currentSeason, seasonById, type Season } from "../../shared/season";
import type { SiteSwitches } from "../../shared/site";
import type { Accounts } from "../accounts";
import { UnknownCommanderError, type CommanderResolver } from "../commanders";
import type { Db } from "../db";
import { ownerKeyMatches } from "../owner-key";
import type { RequestRecord } from "../record";
import { ScryfallUnavailableError } from "../scryfall";
import type { Store, StoredPod } from "../store";
import type { SiteStore } from "../site-store";
import type { FieldErrors } from "../validation";

export type RouteDeps = {
  store: Store;
  commanders: CommanderResolver;
  accounts: Accounts;
  now: () => Date;
  /** What the whole site shares, such as its administrators. */
  site: SiteStore;
  /** The database, for the health facts the Admin page shows. */
  db: Db;
  /** Whether a model is configured, one of the health facts. */
  aiConfigured: boolean;
  /** The record of requests and errors, for the same page. */
  record: RequestRecord;
};

export function fail(
  c: Context,
  status: ContentfulStatusCode,
  code: ApiErrorCode,
  error: string,
  fields?: FieldErrors,
): Response {
  const body: ApiError = fields ? { error, code, fields } : { error, code };
  return c.json(body, status);
}

export const invalid = (c: Context, fields: FieldErrors) =>
  fail(c, 400, "invalid", "The request is not valid.", fields);

export const notFound = (c: Context) => fail(c, 404, "not_found", "Not found.");

export const conflict = (c: Context, error = "That name is already taken.") =>
  fail(c, 409, "conflict", error);

export const privateGames = (c: Context) =>
  fail(c, 403, "private_games", "This pod's game log is visible only to its owner and members.");

export const privateProfile = (c: Context) =>
  fail(c, 403, "private_profile", "This profile is open only to its account and to the players in its pods.");

export const scryfallUnavailable = (c: Context) =>
  fail(c, 503, "scryfall_unavailable", "Commanders can't be looked up right now.");

export const signInRequired = (c: Context) =>
  fail(c, 401, "sign_in_required", "Sign in to do this.");

export const notAllowed = (c: Context, message = "You may not do this in this pod.") =>
  fail(c, 403, "not_allowed", message);

export const invalidClaimLink = (c: Context) =>
  fail(c, 403, "invalid_claim_link", "This personal link is missing or no longer valid.");

/** The JSON body, or undefined when it is missing or not JSON. */
export function readJson(c: Context): Promise<unknown> {
  return c.req.json().catch(() => undefined);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export async function podForSlug(store: Store, slug: string): Promise<StoredPod | null> {
  return store.findPodBySlug(slug);
}

/** The owner key from the header, or null when the header is missing or empty. */
export function ownerKeyFrom(c: Context): string | null {
  const value = c.req.header(OWNER_KEY_HEADER);
  if (typeof value !== "string") return null;
  const key = value.trim();
  return key.length === 0 ? null : key;
}

/** Who is asking, and what they hold for this pod. */
export type Caller = {
  user: SessionUser | null;
  /** The signed-in visitor's membership role, or null. */
  role: PodRole | null;
  /** The roster name this account has claimed in this pod, or null. */
  playerId: string | null;
  keyPresent: boolean;
  keyValid: boolean;
};

/** Resolves the signed-in visitor, their membership and their claimed name. */
export async function callerFor(c: Context, pod: StoredPod, deps: RouteDeps): Promise<Caller> {
  const user = await deps.accounts.sessionUser(c.req.raw.headers);
  const membership = user ? await deps.store.findMember(pod.id, user.id) : null;
  const claimed = user ? await deps.store.playerByAccount(pod.id, user.id) : null;
  const key = ownerKeyFrom(c);

  return {
    user,
    role: membership?.role ?? null,
    playerId: claimed?.id ?? null,
    keyPresent: key !== null,
    keyValid: key !== null && ownerKeyMatches(key, pod.ownerKeyHash),
  };
}

export function accessFor(pod: StoredPod, caller: Caller): PodAccess {
  const isOwner = caller.keyValid || caller.role === "owner";
  const canRecord = caller.keyValid || caller.role === "owner" || caller.role === "recorder";

  return {
    isOwner,
    canRecord,
    canViewGames: !pod.isPrivate || isOwner || caller.role !== null,
    role: caller.role,
    user: caller.user,
    playerId: caller.playerId,
    // Only an owner is told that the pod is hidden, on the pod's settings.
    hiddenFromBoard: isOwner && pod.hiddenFromLeaderboard,
  };
}

const keyRequired = (c: Context) =>
  fail(c, 401, "owner_key_required", `Send the pod's owner key in the ${OWNER_KEY_HEADER} header.`);

const notOwner = (c: Context) =>
  fail(c, 403, "not_owner", "That owner key does not match this pod.");

/**
 * Owner-only actions: the owner key or a signed-in owner. Someone signed in
 * without the role gets not_allowed; anonymous callers keep the old answers.
 */
export function requirePodOwner(c: Context, caller: Caller): Response | null {
  if (caller.keyValid || caller.role === "owner") return null;
  if (caller.user !== null) return notAllowed(c);
  if (caller.keyPresent) return notOwner(c);
  return keyRequired(c);
}

/** Saving, editing and deleting games and players: owner key, owner or recorder. */
export function requireRecord(c: Context, caller: Caller): Response | null {
  if (caller.keyValid || caller.role === "owner" || caller.role === "recorder") return null;
  if (caller.user !== null) return notAllowed(c);
  if (caller.keyPresent) return notOwner(c);
  return keyRequired(c);
}

/**
 * Anything every member of a pod may do, such as setting its banner's scene:
 * an account with a role in the pod or a claimed name there, or the owner
 * key. Someone signed in who is not in the pod gets not_allowed; anyone else
 * is asked to sign in.
 */
export function requirePodMember(c: Context, caller: Caller): Response | null {
  if (caller.keyValid || caller.role !== null || caller.playerId !== null) return null;
  if (caller.user !== null) return notAllowed(c, "Only a member of this pod can do that.");
  return signInRequired(c);
}

/** Attaching an account to a pod needs the key itself, not only an owner role. */
export function requireOwnerKey(c: Context, pod: StoredPod): Response | null {
  const key = ownerKeyFrom(c);
  if (key === null) return keyRequired(c);
  if (!ownerKeyMatches(key, pod.ownerKeyHash)) return notOwner(c);
  return null;
}

/** The administrator asking, or the refusal to answer anyone else. */
export type SiteAdmin = { user: SessionUser } | { denied: Response };

/** A choice a save would make, to be checked against what the site offers. */
export type OfferedChange = {
  list: keyof Omit<SiteSwitches, "trophies">;
  /** The choice in words, for the refusal: "color scheme", "place". */
  singular: string;
  value: unknown;
  /** What the pod or the account has now. The same choice is always allowed. */
  current: unknown;
  /** The field of the request that carries the choice. */
  field: string;
};

/**
 * The fields to refuse when a save would choose something the site's
 * administrator switched off. A pod or an account keeps a choice it already
 * has, so a choice is refused only when it is new.
 */
export function unofferedFields(switches: SiteSwitches, changes: readonly OfferedChange[]): FieldErrors | null {
  const fields: FieldErrors = {};
  for (const change of changes) {
    if (typeof change.value !== "string" || change.value === change.current) continue;
    if ((switches[change.list] as readonly string[]).includes(change.value)) {
      fields[change.field] = `This ${change.singular} is no longer offered. Choose another.`;
    }
  }
  return Object.keys(fields).length === 0 ? null : fields;
}

/**
 * The gate in front of every administration route. A visitor who is not
 * signed in is asked to sign in; one who is signed in but is not an
 * administrator is refused, as a member without the role is in a pod.
 */
export async function siteAdminFor(c: Context, deps: RouteDeps): Promise<SiteAdmin> {
  const user = await deps.accounts.sessionUser(c.req.raw.headers);
  if (!user) return { denied: signInRequired(c) };
  if (!(await deps.site.isAdministrator(user.id))) {
    return { denied: notAllowed(c, "Only the site's administrator can do this.") };
  }
  return { user };
}

export type SeasonResult = { ok: true; season: Season } | { ok: false; fields: FieldErrors };

/** The ?season=YYYY-MM parameter, defaulting to the current season. */
export function seasonFromQuery(value: string | undefined, now: Date): SeasonResult {
  if (value === undefined || value === "") return { ok: true, season: currentSeason(now) };
  try {
    return { ok: true, season: seasonById(value) };
  } catch {
    return { ok: false, fields: { season: 'Use a season id such as 2026-01, or "all".' } };
  }
}

/** The span a pod's statistics cover: one season, or every season together. */
export type StatsPeriod = { kind: "season"; season: Season } | { kind: "all" };

export type StatsPeriodResult = { ok: true; period: StatsPeriod } | { ok: false; fields: FieldErrors };

/** The ?season= parameter of a pod's statistics: a season id, `all` for every season, or the current season by default. */
export function statsPeriodFromQuery(value: string | undefined, now: Date): StatsPeriodResult {
  if (value === ALL_SEASONS) return { ok: true, period: { kind: "all" } };
  const season = seasonFromQuery(value, now);
  return season.ok ? { ok: true, period: { kind: "season", season: season.season } } : season;
}

/** The computer's local date as YYYY-MM-DD. */
export function localToday(now: Date): string {
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Turns a commander lookup failure into an API answer. Returns null for errors
 * the caller should let through (anything that is not about Scryfall).
 */
export function commanderFailure(
  c: Context,
  error: unknown,
  fieldForId: (cardId: string) => string | undefined,
): Response | null {
  if (error instanceof ScryfallUnavailableError) return scryfallUnavailable(c);
  if (error instanceof UnknownCommanderError) {
    return invalid(c, {
      [fieldForId(error.cardId) ?? "commanderCardId"]: "Scryfall does not know this card.",
    });
  }
  return null;
}
