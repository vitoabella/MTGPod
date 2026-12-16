import { describe, expect, it } from "vitest";

import {
  adoptOwnerToken,
  forgetOwnerKey,
  ownerLink,
  ownerStorageKey,
  readOwnerKey,
  readOwnerToken,
  saveOwnerKey,
  slugFromPath,
  type StorageLike,
} from "./owner-key";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return storage;
}

describe("readOwnerToken", () => {
  it("reads the key out of an owner fragment", () => {
    expect(readOwnerToken("#owner=abc-123_XYZ")).toBe("abc-123_XYZ");
  });

  it("decodes an escaped key", () => {
    expect(readOwnerToken("#owner=a%2Fb%2Bc")).toBe("a/b+c");
  });

  it("ignores fragments that are not owner keys", () => {
    expect(readOwnerToken("")).toBeNull();
    expect(readOwnerToken("#standings")).toBeNull();
    expect(readOwnerToken("#owner=")).toBeNull();
    expect(readOwnerToken("#owner=%E0%A4%A")).toBeNull();
  });

  it("rejects keys with whitespace or impossible length", () => {
    expect(readOwnerToken("#owner=two words")).toBeNull();
    expect(readOwnerToken(`#owner=${"a".repeat(1025)}`)).toBeNull();
  });
});

describe("owner key storage", () => {
  it("stores a key under the pod's own name", () => {
    const storage = memoryStorage();
    expect(saveOwnerKey("k7m2q9xtp4bn", "token-1", storage)).toBe(true);
    expect(storage.data.get(ownerStorageKey("k7m2q9xtp4bn"))).toBe("token-1");
    expect(readOwnerKey("k7m2q9xtp4bn", storage)).toBe("token-1");
  });

  it("keeps pods apart", () => {
    const storage = memoryStorage();
    saveOwnerKey("pod-one", "token-one", storage);
    saveOwnerKey("pod-two", "token-two", storage);
    expect(readOwnerKey("pod-one", storage)).toBe("token-one");
    expect(readOwnerKey("pod-two", storage)).toBe("token-two");
  });

  it("forgets a key and reads null without storage", () => {
    const storage = memoryStorage();
    saveOwnerKey("pod", "token", storage);
    forgetOwnerKey("pod", storage);
    expect(readOwnerKey("pod", storage)).toBeNull();
    expect(readOwnerKey("pod", null)).toBeNull();
  });
});

describe("adoptOwnerToken", () => {
  it("stores the key and strips the fragment from the address", () => {
    const storage = memoryStorage();
    const replaced: string[] = [];

    const adopted = adoptOwnerToken({
      slug: "k7m2q9xtp4bn",
      hash: "#owner=secret-token",
      pathname: "/p/k7m2q9xtp4bn",
      search: "?season=2026-09",
      storage,
      replaceState: (_data, _unused, url) => replaced.push(url),
    });

    expect(adopted).toBe(true);
    expect(readOwnerKey("k7m2q9xtp4bn", storage)).toBe("secret-token");
    expect(replaced).toEqual(["/p/k7m2q9xtp4bn?season=2026-09"]);
  });

  it("does nothing without an owner fragment", () => {
    const storage = memoryStorage();
    const replaced: string[] = [];

    const adopted = adoptOwnerToken({
      slug: "pod",
      hash: "",
      pathname: "/p/pod",
      search: "",
      storage,
      replaceState: (_data, _unused, url) => replaced.push(url),
    });

    expect(adopted).toBe(false);
    expect(storage.data.size).toBe(0);
    expect(replaced).toEqual([]);
  });
});

describe("ownerLink", () => {
  it("rebuilds the full link from the stored key", () => {
    expect(ownerLink("k7m2q9xtp4bn", "token-1", "https://mtgpod.example")).toBe(
      "https://mtgpod.example/p/k7m2q9xtp4bn#owner=token-1",
    );
  });

  it("escapes the slug and the key", () => {
    expect(ownerLink("pod one", "a/b", "https://example.test")).toBe(
      "https://example.test/p/pod%20one#owner=a%2Fb",
    );
  });
});

describe("slugFromPath", () => {
  it("reads the pod address from a path", () => {
    expect(slugFromPath("/p/k7m2q9xtp4bn")).toBe("k7m2q9xtp4bn");
    expect(slugFromPath("/p/k7m2q9xtp4bn/")).toBe("k7m2q9xtp4bn");
    expect(slugFromPath("/p/pod%20one")).toBe("pod one");
  });

  it("returns null for other screens", () => {
    expect(slugFromPath("/")).toBeNull();
    expect(slugFromPath("/create")).toBeNull();
    expect(slugFromPath("/p/")).toBeNull();
    expect(slugFromPath("/p/a/extra")).toBeNull();
  });
});
