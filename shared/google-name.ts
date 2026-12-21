/**
 * The account names of someone who signs in with Google.
 *
 * Google gives a person's name in two parts: a given name (the first name) and
 * a family name (the last name). An account made that way takes the family
 * name as its display name, and the given name followed by a random number as
 * its hashtag name: Ada Lovelace becomes `Lovelace#Ada482`, which reads
 * "Lovelace, Ada482" on a player card.
 *
 * The number keeps two people with the same names from sharing an account ID.
 * It cannot promise that on its own, so whoever makes the account for real
 * draws again until the ID is one nobody has.
 *
 * The web app and the API share this file, so a name is read the same way on
 * both sides.
 */

import {
  DISPLAY_NAME_MAX,
  HASHTAG_MAX,
  accountIdFor,
  displayNameProblem,
  hashtagProblem,
} from "./account-name";

export type GoogleName = {
  /** The whole name as Google prints it, such as "Ada Lovelace". */
  name: string;
  /** The first name, when Google gives it on its own. */
  givenName?: string | null;
  /** The last name, when Google gives it on its own. */
  familyName?: string | null;
};

/** What a person is called whose name has nothing an account can show. */
export const GOOGLE_FALLBACK_NAME = "Player";

/** The code a Google sign-up reports when every number it drew was taken. */
export const GOOGLE_NAME_UNAVAILABLE = "google_name_unavailable";

/** The random number after the first name has three digits, from 100 to 999. */
export const GOOGLE_NUMBER_MIN = 100;
export const GOOGLE_NUMBER_MAX = 999;

/** The names a Google sign-in gives an account. */
export type GoogleAccountNames = {
  displayName: string;
  hashtag: string;
  accountId: string;
};

/** A number drawn at random between `GOOGLE_NUMBER_MIN` and `GOOGLE_NUMBER_MAX`. */
export function randomGoogleNumber(random: () => number = Math.random): number {
  const span = GOOGLE_NUMBER_MAX - GOOGLE_NUMBER_MIN + 1;
  return GOOGLE_NUMBER_MIN + Math.floor(random() * span);
}

/** The first word and the last word of a whole name. A name of one word has no last word. */
export function splitFullName(full: string): { given: string; family: string } {
  const words = full.trim().split(/\s+/).filter(Boolean);
  return {
    given: words[0] ?? "",
    family: words.length > 1 ? words[words.length - 1]! : "",
  };
}

/** The two parts of a Google name, each falling back to the words of the whole name. */
function partsOf(name: GoogleName): { given: string; family: string } {
  const words = splitFullName(name.name);
  return {
    given: (name.givenName ?? "").trim() || words.given,
    family: (name.familyName ?? "").trim() || words.family,
  };
}

/**
 * A name as a display name: no `#`, because `#` is what separates the two
 * names of an account ID, and no longer than a display name may be.
 */
function displayNameOf(value: string): string {
  return value
    .replace(/#+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, DISPLAY_NAME_MAX)
    .trim();
}

/**
 * What is left of a name once it can be a hashtag name: its letters, digits,
 * hyphens and underscores, with accented letters reduced to plain ones. Empty
 * when no letter or digit is left.
 */
function hashtagBaseOf(value: string): string {
  const base = value.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "");
  return /[A-Za-z0-9]/.test(base) ? base : "";
}

/**
 * The display name of a Google sign-in: the last name. A person whose name
 * has no last name shows the first name, and a name with nothing to show
 * falls back to `GOOGLE_FALLBACK_NAME`.
 */
export function googleDisplayName(name: GoogleName): string {
  const { given, family } = partsOf(name);
  return displayNameOf(family) || displayNameOf(given) || GOOGLE_FALLBACK_NAME;
}

/**
 * The hashtag name of a Google sign-in: the first name, then `number`. The
 * first name is shortened to leave room for the number. A first name with no
 * letters or digits gives way to the last name, then to the fallback name.
 */
export function googleHashtag(name: GoogleName, number: number): string {
  const { given, family } = partsOf(name);
  const room = HASHTAG_MAX - String(number).length;
  const base =
    hashtagBaseOf(given) || hashtagBaseOf(family) || hashtagBaseOf(GOOGLE_FALLBACK_NAME);
  return `${base.slice(0, Math.max(room, 0))}${number}`;
}

/** The display name, the hashtag name and the ID they make, for one drawn number. */
export function googleAccountNames(name: GoogleName, number: number): GoogleAccountNames {
  const displayName = googleDisplayName(name);
  const hashtag = googleHashtag(name, number);
  return { displayName, hashtag, accountId: accountIdFor(displayName, hashtag) };
}

/**
 * The first reason the names of a Google sign-in could not be kept, or
 * undefined when both follow their rules. It should never find one; it is the
 * check that a change to this file has not broken that.
 */
export function googleNamesProblem(names: GoogleAccountNames): string | undefined {
  return displayNameProblem(names.displayName) ?? hashtagProblem(names.hashtag);
}
