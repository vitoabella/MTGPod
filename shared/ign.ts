/**
 * An IGN (in-game name) is the handle that tells one person apart from another.
 * It belongs to one account, it is unique ignoring case, and a roster name can
 * be linked to an account by it instead of by a personal link.
 *
 * The web app and the API share this file, so a visitor sees the same answer
 * before the request and the API gives the same answer when it arrives.
 */

/** Shortest and longest IGN an account may take. */
export const IGN_MIN = 3;
export const IGN_MAX = 20;

/** Letters, digits, a hyphen or an underscore. No spaces, no other marks. */
export const IGN_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * The first problem with a typed IGN, in plain words, or undefined when it may
 * be used. The rules are the same ones the account table keeps: 3 to 20
 * characters of letters, digits, hyphens and underscores.
 */
export function ignProblem(value: string): string | undefined {
  const ign = value.trim();
  if (ign.length === 0) return "Enter an IGN.";
  if (/\s/.test(ign)) return "An IGN has no spaces.";
  if (ign.length < IGN_MIN) return `Use at least ${IGN_MIN} characters.`;
  if (ign.length > IGN_MAX) return `Use at most ${IGN_MAX} characters.`;
  if (!IGN_PATTERN.test(ign)) return "Use only letters, digits, hyphens and underscores.";
  return undefined;
}

/** True when the IGN follows the rules above. */
export function isIgn(value: string): boolean {
  return ignProblem(value) === undefined;
}

/**
 * An IGN as the account table keeps it: lowercase, so two IGNs that differ only
 * by case can never be two accounts. The typed casing is kept beside it for
 * showing the handle.
 */
export function normalizeIgn(value: string): string {
  return value.trim().toLowerCase();
}
