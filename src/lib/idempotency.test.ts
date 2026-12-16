import { describe, expect, it } from "vitest";

import { LIMITS } from "@shared/api";

import { createIdempotencyKey, isIdempotencyKey, openGameSaveDraft, randomId } from "./idempotency";

describe("isIdempotencyKey", () => {
  it("accepts the contract's letters, digits, hyphens and underscores", () => {
    expect(isIdempotencyKey("abc-123_XYZ")).toBe(true);
    expect(isIdempotencyKey("a".repeat(LIMITS.idempotencyKeyMin))).toBe(true);
    expect(isIdempotencyKey("a".repeat(LIMITS.idempotencyKeyMax))).toBe(true);
  });

  it("rejects keys outside the contract's lengths or character set", () => {
    expect(isIdempotencyKey("a".repeat(LIMITS.idempotencyKeyMin - 1))).toBe(false);
    expect(isIdempotencyKey("a".repeat(LIMITS.idempotencyKeyMax + 1))).toBe(false);
    expect(isIdempotencyKey("has spaces")).toBe(false);
    expect(isIdempotencyKey("has/slash")).toBe(false);
    expect(isIdempotencyKey("")).toBe(false);
  });
});

describe("createIdempotencyKey", () => {
  it("makes a valid key from the platform's random id", () => {
    const key = createIdempotencyKey();
    expect(isIdempotencyKey(key)).toBe(true);
    expect(key).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("drops characters the API will not take", () => {
    const key = createIdempotencyKey(() => "key with spaces/and+more");
    expect(key).toBe("keywithspacesandmore");
    expect(isIdempotencyKey(key)).toBe(true);
  });

  it("pads a too-short value up to the minimum", () => {
    const key = createIdempotencyKey(() => "abc");
    expect(key.length).toBeGreaterThanOrEqual(LIMITS.idempotencyKeyMin);
    expect(isIdempotencyKey(key)).toBe(true);
  });

  it("cuts a too-long value at the maximum", () => {
    const key = createIdempotencyKey(() => "a".repeat(LIMITS.idempotencyKeyMax + 20));
    expect(key).toHaveLength(LIMITS.idempotencyKeyMax);
    expect(isIdempotencyKey(key)).toBe(true);
  });

  it("always returns a usable key", () => {
    expect(isIdempotencyKey(randomId())).toBe(true);
  });
});

describe("openGameSaveDraft", () => {
  it("makes one key for a new game", () => {
    const draft = openGameSaveDraft("create", () => "fixed-key-123");
    expect(draft).toEqual({ mode: "create", idempotencyKey: "fixed-key-123" });
  });

  it("gives every new game its own key", () => {
    const first = openGameSaveDraft("create");
    const second = openGameSaveDraft("create");
    expect(first.idempotencyKey).not.toBe(second.idempotencyKey);
  });

  it("sends no key when editing a saved game", () => {
    expect(openGameSaveDraft("edit")).toEqual({ mode: "edit", idempotencyKey: null });
  });
});
