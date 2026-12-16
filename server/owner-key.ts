import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Owner keys are 32 random bytes. The base64url spelling is safe in a header. */
const OWNER_KEY_BYTES = 32;

/** Creates a new owner key. It is shown to the caller once and only its hash is stored. */
export function generateOwnerKey(): string {
  return randomBytes(OWNER_KEY_BYTES).toString("base64url");
}

/** The value stored for an owner key: its SHA-256 hash as lowercase hex. */
export function hashOwnerKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/**
 * Compares a presented key with the stored hash in constant time.
 * A malformed stored hash simply does not match.
 */
export function ownerKeyMatches(key: string, storedHash: string): boolean {
  const presented = Buffer.from(hashOwnerKey(key), "hex");
  const stored = Buffer.from(storedHash, "hex");
  if (presented.length !== stored.length) return false;
  return timingSafeEqual(presented, stored);
}
