import { describe, expect, it, vi } from "vitest";

import { claimTargetFromPath, claimPagePath, playerPagePath, personalClaimLink, readClaimToken, readClaimTokenForPage, saveClaimToken, forgetClaimToken, adoptClaimToken, claimStorageKey } from "./claim-token";
import type { StorageLike } from "./owner-key";

function memoryStorage(): StorageLike & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}

describe("personal-link addresses", () => {
  it("builds player and claim paths with encoded parts", () => {
    expect(playerPagePath("abc", "player one")).toBe("/p/abc/players/player%20one");
    expect(claimPagePath("abc", "x/y")).toBe("/p/abc/players/x%2Fy/claim");
  });

  it("recognises a player page and a claim page, but not a pod page", () => {
    expect(claimTargetFromPath("/p/abc/players/xyz")).toEqual({
      slug: "abc",
      playerId: "xyz",
      onClaimPage: false,
    });
    expect(claimTargetFromPath("/p/abc/players/xyz/claim")).toEqual({
      slug: "abc",
      playerId: "xyz",
      onClaimPage: true,
    });
    expect(claimTargetFromPath("/p/abc/players/xyz/claim/")?.onClaimPage).toBe(true);
    expect(claimTargetFromPath("/p/abc")).toBeNull();
    expect(claimTargetFromPath("/p/abc/settings")).toBeNull();
    expect(claimTargetFromPath("/p/abc/players/xyz/other")).toBeNull();
  });

  it("decodes a percent-encoded slug and player id", () => {
    expect(claimTargetFromPath("/p/a%20b/players/p%2Fq")).toEqual({
      slug: "a b",
      playerId: "p/q",
      onClaimPage: false,
    });
  });
});

describe("reading a claim fragment", () => {
  it("takes a token only from the claim prefix", () => {
    expect(readClaimToken("#claim=abc123")).toBe("abc123");
    expect(readClaimToken("#claim=abc-123_XYZ")).toBe("abc-123_XYZ");
    expect(readClaimToken("#owner=abc123")).toBeNull();
    expect(readClaimToken("#claim=")).toBeNull();
  });

  it("refuses an empty, malformed, spaced or oversized token", () => {
    expect(readClaimToken("#claim=%E0%A4%A")).toBeNull();
    expect(readClaimToken("#claim=abc%20123")).toBeNull();
    expect(readClaimToken(`#claim=${"x".repeat(1025)}`)).toBeNull();
    expect(readClaimToken("#claim=two words")).toBeNull();
  });
});

describe("keeping the token for this tab", () => {
  it("stores, reads and forgets one token per pod and player", () => {
    const storage = memoryStorage();
    expect(readClaimTokenForPage("abc", "xyz", storage)).toBeNull();

    expect(saveClaimToken("abc", "xyz", "token-1", storage)).toBe(true);
    expect(readClaimTokenForPage("abc", "xyz", storage)).toBe("token-1");
    expect(readClaimTokenForPage("abc", "other", storage)).toBeNull();
    expect(storage.entries.get(claimStorageKey("abc", "xyz"))).toBe("token-1");

    forgetClaimToken("abc", "xyz", storage);
    expect(readClaimTokenForPage("abc", "xyz", storage)).toBeNull();
  });

  it("reports a refused write instead of throwing", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    expect(saveClaimToken("abc", "xyz", "token", storage)).toBe(false);
    expect(readClaimTokenForPage("abc", "xyz", storage)).toBeNull();
  });

  it("adopts the fragment, stores the token, and strips the address", () => {
    const storage = memoryStorage();
    const replaceState = vi.fn();

    const adopted = adoptClaimToken({
      slug: "abc",
      playerId: "xyz",
      hash: "#claim=secret-token",
      pathname: "/p/abc/players/xyz",
      search: "?season=2026-09",
      storage,
      replaceState,
    });

    expect(adopted).toBe(true);
    expect(readClaimTokenForPage("abc", "xyz", storage)).toBe("secret-token");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/p/abc/players/xyz?season=2026-09");
  });

  it("leaves the address alone when the fragment is not a claim token", () => {
    const storage = memoryStorage();
    const replaceState = vi.fn();

    expect(
      adoptClaimToken({
        slug: "abc",
        playerId: "xyz",
        hash: "#owner=key",
        pathname: "/p/abc/players/xyz",
        search: "",
        storage,
        replaceState,
      }),
    ).toBe(false);
    expect(storage.entries.size).toBe(0);
    expect(replaceState).not.toHaveBeenCalled();
  });

  it("keeps the fragment when this browser refuses to store the token", () => {
    const replaceState = vi.fn();
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };

    expect(
      adoptClaimToken({
        slug: "abc",
        playerId: "xyz",
        hash: "#claim=secret-token",
        pathname: "/p/abc/players/xyz",
        search: "",
        storage,
        replaceState,
      }),
    ).toBe(false);
    expect(replaceState).not.toHaveBeenCalled();
  });
});

describe("the personal link itself", () => {
  it("points at the player page and keeps the token in the fragment", () => {
    expect(personalClaimLink("abc", "xyz", "tok en", "https://pod.example")).toBe(
      "https://pod.example/p/abc/players/xyz#claim=tok%20en",
    );
  });
});
