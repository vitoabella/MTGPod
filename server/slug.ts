import { randomBytes } from "node:crypto";

/** Pod slugs are short enough to share and long enough not to guess. */
export const SLUG_LENGTH = 12;

/** Lowercase only, without the characters that are easy to confuse (0/o, 1/l/i). */
export const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Bytes at or above this value are rejected so every letter is equally likely. */
const UNBIASED_LIMIT = Math.floor(256 / SLUG_ALPHABET.length) * SLUG_ALPHABET.length;

/** Creates a random pod address such as "k7m2q9xtp4bn". */
export function generateSlug(length = SLUG_LENGTH): string {
  let slug = "";
  while (slug.length < length) {
    for (const byte of randomBytes(length)) {
      if (byte >= UNBIASED_LIMIT) continue;
      slug += SLUG_ALPHABET[byte % SLUG_ALPHABET.length];
      if (slug.length === length) break;
    }
  }
  return slug;
}
