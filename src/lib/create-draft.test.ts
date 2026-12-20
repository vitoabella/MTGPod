import { describe, expect, it } from "vitest";

import { clearCreateDraft, readCreateDraft, writeCreateDraft } from "./create-draft";
import type { StorageLike } from "./owner-key";
import type { CreatePodResponse } from "@shared/api";

const CREATED: CreatePodResponse = {
  pod: {
    name: "Thursday_Night#Pod",
    tagline: "Commander games, recorded by hand after play",
    isPrivate: false,
    seasonIds: ["2026-09", "2026-05"],
    skin: { accent: "gold", pattern: "grid" },
    banner: { scene: "void" },
    timeZone: "UTC",
    deletion: null,
  },
  ownerToken: "owner-token-123",
  inviteToken: "invite-token-123",
};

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

describe("create draft storage", () => {
  it("round-trips the unsaved creation for this tab", () => {
    const storage = memoryStorage();
    expect(writeCreateDraft(CREATED, storage)).toBe(true);
    expect(readCreateDraft(storage)).toEqual(CREATED);
  });

  it("keeps only one draft, so a later creation replaces the earlier one", () => {
    const storage = memoryStorage();
    writeCreateDraft(CREATED, storage);
    const second: CreatePodResponse = {
      pod: { ...CREATED.pod, name: "Second_Pod#Pod" },
      ownerToken: "second-owner-token",
      inviteToken: "second-invite-token",
    };
    writeCreateDraft(second, storage);
    expect(readCreateDraft(storage)).toEqual(second);
  });

  it("clears the draft", () => {
    const storage = memoryStorage();
    writeCreateDraft(CREATED, storage);
    clearCreateDraft(storage);
    expect(readCreateDraft(storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("rejects text that is not a draft and removes it", () => {
    const storage = memoryStorage({ "mtgpod.createDraft": "not json" });
    expect(readCreateDraft(storage)).toBeNull();
    expect(storage.data.has("mtgpod.createDraft")).toBe(false);
  });

  it("rejects an old or unknown version", () => {
    const storage = memoryStorage({
      "mtgpod.createDraft": JSON.stringify({ version: 0, created: CREATED }),
    });
    expect(readCreateDraft(storage)).toBeNull();
    expect(storage.data.has("mtgpod.createDraft")).toBe(false);
  });

  it("rejects a draft with a missing key or a malformed pod", () => {
    const missingKey = memoryStorage({
      "mtgpod.createDraft": JSON.stringify({
        version: 1,
        created: { pod: CREATED.pod, ownerToken: "" },
      }),
    });
    expect(readCreateDraft(missingKey)).toBeNull();

    const badPod = memoryStorage({
      "mtgpod.createDraft": JSON.stringify({
        version: 1,
        created: { pod: { name: "Second Pod" }, ownerToken: "token" },
      }),
    });
    expect(readCreateDraft(badPod)).toBeNull();

    // A draft from before names were addresses named its pod in a way no pod is named now.
    const oldDraft = memoryStorage({
      "mtgpod.createDraft": JSON.stringify({
        version: 1,
        created: { pod: { slug: "k7m2q9xtp4bn", ...CREATED.pod, name: "Thursday Night Pod" }, ownerToken: "token", inviteToken: "invite" },
      }),
    });
    expect(readCreateDraft(oldDraft)).toBeNull();

    // A draft from before invite links existed has no invite link to show.
    const noInvite = memoryStorage({
      "mtgpod.createDraft": JSON.stringify({ version: 1, created: { pod: CREATED.pod, ownerToken: "token" } }),
    });
    expect(readCreateDraft(noInvite)).toBeNull();
    expect(noInvite.data.has("mtgpod.createDraft")).toBe(false);
  });

  it("reads nothing without storage", () => {
    expect(readCreateDraft(null)).toBeNull();
    expect(writeCreateDraft(CREATED, null)).toBe(false);
  });
});
