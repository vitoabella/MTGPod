import { describe, expect, it } from "vitest";

import { clearPendingClaim, pendingClaimKey, readPendingClaim, savePendingClaim } from "./pending-claim";
import type { StorageLike } from "./owner-key";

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

describe("a pending claim", () => {
  it("keeps one name per pod, whatever casing the pod's address was opened in", () => {
    const storage = memoryStorage();
    expect(savePendingClaim("Vitos_Pod#Best", "player-1", storage)).toBe(true);
    expect(storage.data.get(pendingClaimKey("Vitos_Pod#Best"))).toBe("player-1");
    expect(readPendingClaim("vitos_pod#best", storage)).toBe("player-1");
    expect(readPendingClaim("Other_Pod#Pod", storage)).toBeNull();
  });

  it("is cleared once it is used, and reads nothing without storage", () => {
    const storage = memoryStorage();
    savePendingClaim("Vitos_Pod#Best", "player-1", storage);
    clearPendingClaim("Vitos_Pod#Best", storage);
    expect(readPendingClaim("Vitos_Pod#Best", storage)).toBeNull();
    expect(storage.data.size).toBe(0);

    expect(readPendingClaim("Vitos_Pod#Best", null)).toBeNull();
    expect(savePendingClaim("Vitos_Pod#Best", "player-1", null)).toBe(false);
  });

  it("ignores a note that is empty", () => {
    expect(readPendingClaim("Vitos_Pod#Best", memoryStorage({ [pendingClaimKey("Vitos_Pod#Best")]: "  " }))).toBeNull();
  });
});
