import { describe, expect, it, vi } from "vitest";

import {
  claimTargetFromPath,
  claimPagePath,
  playerPagePath,
  personalClaimLink,
  readClaimToken,
  readClaimTokenForPage,
  saveClaimToken,
  forgetClaimToken,
  moveClaimToken,
  adoptClaimToken,
  claimStorageKey,
} from "./claim-token";
import type { StorageLike } from "./owner-key";

const POD = "Vitos_Pod#Best";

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
  it("builds player and claim paths under the pod's name, with every part encoded", () => {
    expect(playerPagePath(POD, "player one")).toBe("/Vitos_Pod%23Best/players/player%20one");
    expect(claimPagePath(POD, "x/y")).toBe("/Vitos_Pod%23Best/players/x%2Fy/claim");
  });

  it("recognises a player page and a claim page, but not a pod page or another screen", () => {
    expect(claimTargetFromPath("/Vitos_Pod%23Best/players/xyz")).toEqual({
      name: POD,
      playerId: "xyz",
      onClaimPage: false,
    });
    expect(claimTargetFromPath("/Vitos_Pod%23Best/players/xyz/claim")).toEqual({
      name: POD,
      playerId: "xyz",
      onClaimPage: true,
    });
    expect(claimTargetFromPath("/Vitos_Pod%23Best/players/xyz/claim/")?.onClaimPage).toBe(true);
    expect(claimTargetFromPath("/Vitos_Pod%23Best")).toBeNull();
    expect(claimTargetFromPath("/Vitos_Pod%23Best/settings")).toBeNull();
    expect(claimTargetFromPath("/Vitos_Pod%23Best/players/xyz/other")).toBeNull();
  });

  it("reads the name back in any casing, and decodes the player id", () => {
    expect(claimTargetFromPath("/vitos_pod%23best/players/p%2Fq")).toEqual({
      name: "vitos_pod#best",
      playerId: "p/q",
      onClaimPage: false,
    });
  });

  it("is not fooled by an address whose first segment is not a pod name", () => {
    expect(claimTargetFromPath("/u/Alice/players/xyz")).toBeNull();
    expect(claimTargetFromPath("/Vitos_Pod/players/xyz")).toBeNull();
    expect(claimTargetFromPath("/Vito's_Pod%23Best/players/xyz")).toBeNull();
    expect(claimTargetFromPath("/Vitos_Pod%23Be%zz/players/xyz")).toBeNull();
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
    expect(readClaimTokenForPage(POD, "xyz", storage)).toBeNull();

    expect(saveClaimToken(POD, "xyz", "token-1", storage)).toBe(true);
    expect(readClaimTokenForPage(POD, "xyz", storage)).toBe("token-1");
    expect(readClaimTokenForPage(POD, "other", storage)).toBeNull();
    expect(storage.entries.get(claimStorageKey(POD, "xyz"))).toBe("token-1");
    // The pod is named in lower case, so the address's casing does not matter.
    expect(readClaimTokenForPage("vitos_pod#best", "xyz", storage)).toBe("token-1");

    forgetClaimToken(POD, "xyz", storage);
    expect(readClaimTokenForPage(POD, "xyz", storage)).toBeNull();
  });

  it("carries a player's token to a pod's new name", () => {
    const storage = memoryStorage();
    saveClaimToken("Old_Pod#Name", "xyz", "token-1", storage);
    saveClaimToken("Old_Pod#Name", "other", "token-2", storage);

    moveClaimToken("Old_Pod#Name", "New_Pod#Name", "xyz", storage);
    expect(readClaimTokenForPage("New_Pod#Name", "xyz", storage)).toBe("token-1");
    expect(readClaimTokenForPage("Old_Pod#Name", "xyz", storage)).toBeNull();
    // Only the player asked about moves.
    expect(readClaimTokenForPage("Old_Pod#Name", "other", storage)).toBe("token-2");

    // The same name in another casing is the same pod.
    moveClaimToken("New_Pod#Name", "new_pod#name", "xyz", storage);
    expect(readClaimTokenForPage("New_Pod#Name", "xyz", storage)).toBe("token-1");
  });

  it("reports a refused write instead of throwing", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    expect(saveClaimToken(POD, "xyz", "token", storage)).toBe(false);
    expect(readClaimTokenForPage(POD, "xyz", storage)).toBeNull();
  });

  it("adopts the fragment, stores the token, and strips the address", () => {
    const storage = memoryStorage();
    const replaceState = vi.fn();

    const adopted = adoptClaimToken({
      name: POD,
      playerId: "xyz",
      hash: "#claim=secret-token",
      pathname: "/Vitos_Pod%23Best/players/xyz",
      search: "?season=2026-09",
      storage,
      replaceState,
    });

    expect(adopted).toBe(true);
    expect(readClaimTokenForPage(POD, "xyz", storage)).toBe("secret-token");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/Vitos_Pod%23Best/players/xyz?season=2026-09");
  });

  it("leaves the address alone when the fragment is not a claim token", () => {
    const storage = memoryStorage();
    const replaceState = vi.fn();

    expect(
      adoptClaimToken({
        name: POD,
        playerId: "xyz",
        hash: "#owner=key",
        pathname: "/Vitos_Pod%23Best/players/xyz",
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
        name: POD,
        playerId: "xyz",
        hash: "#claim=secret-token",
        pathname: "/Vitos_Pod%23Best/players/xyz",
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
    expect(personalClaimLink(POD, "xyz", "tok en", "https://pod.example")).toBe(
      "https://pod.example/Vitos_Pod%23Best/players/xyz#claim=tok%20en",
    );
  });
});
