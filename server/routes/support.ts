import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import {
  OWNER_KEY_HEADER,
  type ApiError,
  type ApiErrorCode,
} from "../../shared/api";
import { currentSeason, seasonById, type Season } from "../../shared/season";
import { UnknownCommanderError, type CommanderResolver } from "../commanders";
import { ownerKeyMatches } from "../owner-key";
import { ScryfallUnavailableError } from "../scryfall";
import type { Store, StoredPod } from "../store";
import type { FieldErrors } from "../validation";

export type RouteDeps = {
  store: Store;
  commanders: CommanderResolver;
  now: () => Date;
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
  fail(c, 403, "private_games", "This pod's game log is visible only to its owner.");

export const scryfallUnavailable = (c: Context) =>
  fail(c, 503, "scryfall_unavailable", "Commanders can't be looked up right now.");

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

/** True when the caller sent this pod's owner key. */
export function isOwnerRequest(c: Context, pod: StoredPod): boolean {
  const key = ownerKeyFrom(c);
  return key !== null && ownerKeyMatches(key, pod.ownerKeyHash);
}

/**
 * Answers 401 when the owner key is missing and 403 when it is wrong.
 * Returns null when the caller may go ahead.
 */
export function requireOwner(c: Context, pod: StoredPod): Response | null {
  const key = ownerKeyFrom(c);
  if (key === null) {
    return fail(c, 401, "owner_key_required", `Send the pod's owner key in the ${OWNER_KEY_HEADER} header.`);
  }
  if (!ownerKeyMatches(key, pod.ownerKeyHash)) {
    return fail(c, 403, "not_owner", "That owner key does not match this pod.");
  }
  return null;
}

export type SeasonResult = { ok: true; season: Season } | { ok: false; fields: FieldErrors };

/** The ?season=YYYY-MM parameter, defaulting to the current season. */
export function seasonFromQuery(value: string | undefined, now: Date): SeasonResult {
  if (value === undefined || value === "") return { ok: true, season: currentSeason(now) };
  try {
    return { ok: true, season: seasonById(value) };
  } catch {
    return { ok: false, fields: { season: "Use a season id such as 2026-01." } };
  }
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
