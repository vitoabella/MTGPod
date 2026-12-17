/**
 * An account's name and its ID.
 *
 * Every account has a display name and a hashtag name. The two together are
 * the account's ID: the display name, a `#`, and the hashtag name, for example
 * `Vito#the_Powerful`. The ID is unique ignoring case, while the display name
 * may repeat and a hashtag name may repeat under another display name.
 *
 * A hashtag name is typed with spaces and kept without them: each space is
 * kept as an underscore, and every underscore is shown again as a space. So
 * the ID above is kept as `Vito#the_Powerful` and shown as `Vito#the Powerful`.
 *
 * On a player card the ID reads as a title: the display name, a comma, and the
 * hashtag name with its underscores and hyphens turned into spaces, in the
 * casing the person typed (`Vito, the Powerful`).
 *
 * The web app and the API share this file, so a visitor sees the same answer
 * before the request and the API gives the same answer when it arrives.
 */

/** Longest display name an account may take. The sign-in service keeps the name itself. */
export const DISPLAY_NAME_MAX = 60;

/** Longest hashtag name an account may take. The shortest is 1: an empty name is refused. */
export const HASHTAG_MAX = 20;

/** Letters, digits, a hyphen or an underscore. No spaces, no `#`, no other marks. */
export const HASHTAG_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * The first problem with a typed display name, in plain words, or undefined
 * when it may be used. A display name may repeat between accounts; it may not
 * contain a `#`, because the `#` separates it from the hashtag name.
 */
export function displayNameProblem(value: string): string | undefined {
  const name = value.trim();
  if (name.length === 0) return "Enter the name you want to show on your pods.";
  if (name.includes("#")) return "A display name has no #.";
  if (name.length > DISPLAY_NAME_MAX) return `Keep the name to ${DISPLAY_NAME_MAX} characters.`;
  return undefined;
}

/**
 * The first problem with a typed hashtag name, in plain words, or undefined
 * when it may be used: 1 to 20 letters, digits, hyphens or underscores.
 */
export function hashtagProblem(value: string): string | undefined {
  const hashtag = value.trim();
  if (hashtag.length === 0) return "Enter a hashtag name.";
  if (/\s/.test(hashtag)) return "A hashtag name has no spaces.";
  if (hashtag.includes("#")) return "A hashtag name has no #.";
  if (hashtag.length > HASHTAG_MAX) return `Use at most ${HASHTAG_MAX} characters.`;
  if (!HASHTAG_PATTERN.test(hashtag)) {
    return "Use only letters, digits, hyphens and underscores.";
  }
  return undefined;
}

/** The account's ID as it is typed: the display name, a `#`, and the hashtag name. */
export function accountIdFor(displayName: string, hashtag: string): string {
  return `${displayName.trim()}#${hashtag.trim()}`;
}

/**
 * A hashtag name as it is kept. A person may type a space in one, but a space
 * cannot stand in an account ID or in an address, so each space typed is kept
 * as an underscore: `Mob Boss` is kept as `Mob_Boss`. The web app sends this
 * form and the API keeps it; the person never sees it.
 */
export function hashtagForStorage(typed: string): string {
  return typed.trim().replace(/\s/g, "_");
}

/** A hashtag name as it is shown: every underscore it was kept with stands for the space the person typed. */
export function hashtagForDisplay(kept: string): string {
  return kept.replace(/_/g, " ");
}

/**
 * The first problem with a hashtag name as it was typed, in plain words, or
 * undefined when it may be used. Spaces are allowed: each is kept as an
 * underscore, so `Mob Boss` and `Mob_Boss` are one name.
 */
export function typedHashtagProblem(typed: string): string | undefined {
  return hashtagProblem(hashtagForStorage(typed));
}

/** A typed account ID as it is kept, or null when it is not shaped like one. The hashtag name's spaces are kept as underscores. */
export function accountIdForStorage(typed: string): string | null {
  const parts = splitAccountId(typed);
  return parts ? accountIdFor(parts.displayName, hashtagForStorage(parts.hashtag)) : null;
}

/**
 * The first problem with an account ID as it was typed, in plain words, or
 * undefined when it is shaped like one and both halves follow their rules. The
 * hashtag name may be typed with spaces.
 */
export function typedAccountIdProblem(typed: string): string | undefined {
  const kept = accountIdForStorage(typed);
  return kept === null ? "Enter an account ID, like Vito#the Powerful." : accountIdProblem(kept);
}

/** An account ID as it is shown: the hashtag name's underscores stand for the spaces they keep. An ID that is not shaped like one is shown as it is. */
export function accountIdForDisplay(kept: string): string {
  const parts = splitAccountId(kept);
  return parts ? accountIdFor(parts.displayName, hashtagForDisplay(parts.hashtag)) : kept.trim();
}

/** The two halves of a typed account ID, or null when it is not shaped like one. */
export function splitAccountId(value: string): { displayName: string; hashtag: string } | null {
  const accountId = value.trim();
  // The hashtag name has no `#`, so the last one separates the two halves.
  const at = accountId.lastIndexOf("#");
  if (at <= 0 || at === accountId.length - 1) return null;
  const displayName = accountId.slice(0, at).trim();
  const hashtag = accountId.slice(at + 1).trim();
  if (displayName.length === 0 || hashtag.length === 0) return null;
  return { displayName, hashtag };
}

/**
 * The first problem with a typed account ID, in plain words, or undefined when
 * it is shaped like one and both halves follow their rules.
 */
export function accountIdProblem(value: string): string | undefined {
  const parts = splitAccountId(value);
  if (!parts) return "Enter an account ID, like Vito#the_Powerful.";
  return displayNameProblem(parts.displayName) ?? hashtagProblem(parts.hashtag);
}

/** An account ID as the account table keeps it: lowercase, so two IDs differing only by case are one. */
export function normalizeAccountId(value: string): string {
  return value.trim().toLowerCase();
}

/** The ID reads as a title: the display name, a comma, and the hashtag name's marks turned into spaces. */
export function titleForAccount(displayName: string, hashtag: string): string {
  const words = hashtag
    .trim()
    .replace(/[_-]+/g, " ")
    .trim();
  return `${displayName.trim()}, ${words}`;
}

/** The title form of a typed account ID, or the ID itself when it is not shaped like one. */
export function titleForAccountId(accountId: string): string {
  const parts = splitAccountId(accountId);
  return parts ? titleForAccount(parts.displayName, parts.hashtag) : accountId.trim();
}
