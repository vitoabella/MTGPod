import { describe, expect, it } from "vitest";

import { generateOwnerKey, hashOwnerKey, ownerKeyMatches } from "./owner-key";
import { SLUG_ALPHABET, SLUG_LENGTH, generateSlug } from "./slug";

describe("pod slugs", () => {
  it("are 12 characters from the unambiguous alphabet", () => {
    for (let index = 0; index < 200; index += 1) {
      const slug = generateSlug();
      expect(slug).toHaveLength(SLUG_LENGTH);
      for (const letter of slug) {
        expect(SLUG_ALPHABET).toContain(letter);
      }
      expect(slug).not.toMatch(/[01oli]/);
    }
  });

  it("do not repeat in practice", () => {
    const slugs = new Set(Array.from({ length: 1000 }, () => generateSlug()));
    expect(slugs.size).toBe(1000);
  });
});

describe("owner keys", () => {
  it("are random base64url text", () => {
    const keys = new Set(Array.from({ length: 200 }, () => generateOwnerKey()));
    expect(keys.size).toBe(200);
    for (const key of keys) {
      expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });

  it("hash to stable SHA-256 hex", () => {
    const key = generateOwnerKey();
    const hash = hashOwnerKey(key);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashOwnerKey(key)).toBe(hash);
    expect(hash).not.toBe(key);
  });

  it("match only their own stored hash", () => {
    const key = generateOwnerKey();
    const other = generateOwnerKey();
    const hash = hashOwnerKey(key);

    expect(ownerKeyMatches(key, hash)).toBe(true);
    expect(ownerKeyMatches(other, hash)).toBe(false);
    expect(ownerKeyMatches("", hash)).toBe(false);
    expect(ownerKeyMatches(key, "not-a-hash")).toBe(false);
    expect(ownerKeyMatches(key, hash.slice(0, 32))).toBe(false);
  });
});
