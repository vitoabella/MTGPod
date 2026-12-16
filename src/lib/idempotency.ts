/**
 * A save that can be retried without saving the game twice.
 *
 * The record form gets one key when it opens for a new game. Every attempt of
 * that same form sends the key, so a lost response can be retried safely. An
 * edit is a whole-game replacement and sends no key.
 */
import { LIMITS } from "@shared/api";

const KEY_PATTERN = /^[A-Za-z0-9_-]+$/;

/** True when the API will accept the value as an idempotency key. */
export function isIdempotencyKey(value: string): boolean {
  return (
    value.length >= LIMITS.idempotencyKeyMin &&
    value.length <= LIMITS.idempotencyKeyMax &&
    KEY_PATTERN.test(value)
  );
}

/** A random string for a key. `crypto.randomUUID` is used where it exists. */
export function randomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * A key the API accepts, built from the generator's value. Characters outside
 * the contract's set are dropped; a value that is too short is padded with
 * random characters and a value that is too long is cut.
 */
export function createIdempotencyKey(generate: () => string = randomId): string {
  const cleaned = generate().replace(/[^A-Za-z0-9_-]/g, "");
  if (isIdempotencyKey(cleaned)) return cleaned;

  const padded = `${cleaned}${randomId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  return padded.slice(0, LIMITS.idempotencyKeyMax).padEnd(LIMITS.idempotencyKeyMin, "0");
}

export type GameSaveMode = "create" | "edit";

export type GameSaveDraft = {
  mode: GameSaveMode;
  /** Sent on every POST for this form; null for an edit, which sends none. */
  idempotencyKey: string | null;
};

/** A fresh save draft for one opening of the record form. */
export function openGameSaveDraft(mode: GameSaveMode, generate: () => string = randomId): GameSaveDraft {
  return {
    mode,
    idempotencyKey: mode === "create" ? createIdempotencyKey(generate) : null,
  };
}
