import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Personal claim links carry 32 random bytes, like owner keys. */
const CLAIM_TOKEN_BYTES = 32;

export function generateClaimToken(): string {
  return randomBytes(CLAIM_TOKEN_BYTES).toString("base64url");
}

/** The value stored for a claim link: its SHA-256 hash as lowercase hex. */
export function hashClaimToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time check of a presented claim token against the stored hash. */
export function claimTokenMatches(token: string, storedHash: string): boolean {
  const presented = Buffer.from(hashClaimToken(token), "hex");
  const stored = Buffer.from(storedHash, "hex");
  if (presented.length !== stored.length) return false;
  return timingSafeEqual(presented, stored);
}
