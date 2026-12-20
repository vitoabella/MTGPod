import { describe, expect, it } from "vitest";

import {
  adoptInviteToken,
  adoptOwnerToken,
  forgetInviteKey,
  forgetOwnerKey,
  inviteLink,
  inviteStorageKey,
  moveOwnerKey,
  ownerLink,
  ownerStorageKey,
  readInviteKey,
  readInviteToken,
  readOwnerKey,
  readOwnerToken,
  readPodKey,
  saveInviteKey,
  saveOwnerKey,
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
    expect(saveOwnerKey("Vitos_Pod#Best", "token-1", storage)).toBe(true);
    expect(storage.data.get(ownerStorageKey("Vitos_Pod#Best"))).toBe("token-1");
    expect(readOwnerKey("Vitos_Pod#Best", storage)).toBe("token-1");
  });

  it("is the same key whatever casing the pod's address was opened in", () => {
    const storage = memoryStorage();
    saveOwnerKey("Vitos_Pod#Best", "token-1", storage);
    expect(ownerStorageKey("vitos_pod#best")).toBe(ownerStorageKey("Vitos_Pod#Best"));
    expect(readOwnerKey("VITOS_POD#BEST", storage)).toBe("token-1");
    expect(readOwnerKey(" Vitos_Pod#Best ", storage)).toBe("token-1");
  });

  it("keeps pods apart", () => {
    const storage = memoryStorage();
    saveOwnerKey("Thursday_Night#Pod", "token-one", storage);
    saveOwnerKey("Weekend_Pod#Pod", "token-two", storage);
    expect(readOwnerKey("Thursday_Night#Pod", storage)).toBe("token-one");
    expect(readOwnerKey("Weekend_Pod#Pod", storage)).toBe("token-two");
  });

  it("forgets a key and reads null without storage", () => {
    const storage = memoryStorage();
    saveOwnerKey("pod", "token", storage);
    forgetOwnerKey("pod", storage);
    expect(readOwnerKey("pod", storage)).toBeNull();
    expect(readOwnerKey("pod", null)).toBeNull();
  });

  it("carries a key to a pod's new name, and leaves everything else alone", () => {
    const storage = memoryStorage({ [ownerStorageKey("Old_Pod#Name")]: "token-1" });
    moveOwnerKey("Old_Pod#Name", "New_Pod#Name", storage);
    expect(readOwnerKey("New_Pod#Name", storage)).toBe("token-1");
    expect(readOwnerKey("Old_Pod#Name", storage)).toBeNull();

    // Nothing to carry: no key is invented.
    moveOwnerKey("Nobody_Pod#Name", "Third_Pod#Name", storage);
    expect(readOwnerKey("New_Pod#Name", storage)).toBe("token-1");
    expect(readOwnerKey("Third_Pod#Name", storage)).toBeNull();

    // The same name in another casing is the same pod: its key stays where it is.
    saveOwnerKey("Third_Pod#Name", "token-3", storage);
    moveOwnerKey("Third_Pod#Name", "third_pod#name", storage);
    expect(readOwnerKey("Third_Pod#Name", storage)).toBe("token-3");
  });
});

describe("adoptOwnerToken", () => {
  it("stores the key and strips the fragment from the address", () => {
    const storage = memoryStorage();
    const replaced: string[] = [];

    const adopted = adoptOwnerToken({
      name: "Vitos_Pod#Best",
      hash: "#owner=secret-token",
      pathname: "/Vitos_Pod%23Best",
      search: "?season=2026-09",
      storage,
      replaceState: (_data, _unused, url) => replaced.push(url),
    });

    expect(adopted).toBe(true);
    expect(readOwnerKey("Vitos_Pod#Best", storage)).toBe("secret-token");
    expect(replaced).toEqual(["/Vitos_Pod%23Best?season=2026-09"]);
  });

  it("does nothing without an owner fragment", () => {
    const storage = memoryStorage();
    const replaced: string[] = [];

    const adopted = adoptOwnerToken({
      name: "Vitos_Pod#Best",
      hash: "",
      pathname: "/Vitos_Pod%23Best",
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
    expect(ownerLink("Vitos_Pod#Best", "token-1", "https://mtgpod.example")).toBe(
      "https://mtgpod.example/Vitos_Pod%23Best#owner=token-1",
    );
  });

  it("escapes the name and the key", () => {
    expect(ownerLink("pod one", "a/b", "https://example.test")).toBe(
      "https://example.test/pod%20one#owner=a%2Fb",
    );
  });
});

describe("the invite link's key", () => {
  it("is read out of an invite fragment, and from no other", () => {
    expect(readInviteToken("#invite=abc-123_XYZ")).toBe("abc-123_XYZ");
    expect(readInviteToken("#invite=a%2Fb")).toBe("a/b");
    expect(readInviteToken("#owner=abc")).toBeNull();
    expect(readInviteToken("#invite=")).toBeNull();
    expect(readInviteToken("#invite=two words")).toBeNull();
    // Each reader knows its own link alone.
    expect(readOwnerToken("#invite=abc")).toBeNull();
  });

  it("is kept apart from the owner key, under the same pod name", () => {
    const storage = memoryStorage();
    expect(saveInviteKey("Vitos_Pod#Best", "invite-1", storage)).toBe(true);
    expect(storage.data.get(inviteStorageKey("Vitos_Pod#Best"))).toBe("invite-1");
    expect(readInviteKey("vitos_pod#best", storage)).toBe("invite-1");
    expect(readOwnerKey("Vitos_Pod#Best", storage)).toBeNull();
    forgetInviteKey("Vitos_Pod#Best", storage);
    expect(readInviteKey("Vitos_Pod#Best", storage)).toBeNull();
    expect(readInviteKey("Vitos_Pod#Best", null)).toBeNull();
  });

  it("sends the owner key first, and the invite key when that is all the browser holds", () => {
    const storage = memoryStorage();
    expect(readPodKey("Vitos_Pod#Best", storage)).toBeNull();
    saveInviteKey("Vitos_Pod#Best", "invite-1", storage);
    expect(readPodKey("Vitos_Pod#Best", storage)).toBe("invite-1");
    saveOwnerKey("Vitos_Pod#Best", "owner-1", storage);
    expect(readPodKey("Vitos_Pod#Best", storage)).toBe("owner-1");
  });

  it("follows the pod to a new name with the owner key", () => {
    const storage = memoryStorage({
      [ownerStorageKey("Old_Pod#Name")]: "owner-1",
      [inviteStorageKey("Old_Pod#Name")]: "invite-1",
    });
    moveOwnerKey("Old_Pod#Name", "New_Pod#Name", storage);
    expect(readOwnerKey("New_Pod#Name", storage)).toBe("owner-1");
    expect(readInviteKey("New_Pod#Name", storage)).toBe("invite-1");
    expect(readOwnerKey("Old_Pod#Name", storage)).toBeNull();
    expect(readInviteKey("Old_Pod#Name", storage)).toBeNull();
  });

  it("is taken from an invite link and the fragment is stripped, as an owner key is", () => {
    const storage = memoryStorage();
    const replaced: string[] = [];

    const adopted = adoptInviteToken({
      name: "Vitos_Pod#Best",
      hash: "#invite=invite-1",
      pathname: "/Vitos_Pod%23Best",
      search: "",
      storage,
      replaceState: (_data, _unused, url) => replaced.push(url),
    });

    expect(adopted).toBe(true);
    expect(readInviteKey("Vitos_Pod#Best", storage)).toBe("invite-1");
    expect(replaced).toEqual(["/Vitos_Pod%23Best"]);
    // The owner reader leaves an invite link alone.
    expect(
      adoptOwnerToken({
        name: "Vitos_Pod#Best",
        hash: "#invite=invite-2",
        pathname: "/Vitos_Pod%23Best",
        search: "",
        storage,
      }),
    ).toBe(false);
    expect(readInviteKey("Vitos_Pod#Best", storage)).toBe("invite-1");
  });

  it("rebuilds the invite link from the stored key", () => {
    expect(inviteLink("Vitos_Pod#Best", "invite-1", "https://mtgpod.example")).toBe(
      "https://mtgpod.example/Vitos_Pod%23Best#invite=invite-1",
    );
    expect(inviteLink("pod one", "a/b", "https://example.test")).toBe(
      "https://example.test/pod%20one#invite=a%2Fb",
    );
  });
});
