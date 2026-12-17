import { describe, expect, it, vi } from "vitest";

import { CARD_BODIES, CARD_HAIRS, CARD_SKINS, DEFAULT_PLAYER_CARD } from "@shared/api";

import {
  PROFILE_PREVIEW_PATH,
  createGooglePreview,
  loadGooglePreview,
  previewCard,
  saveGooglePreview,
} from "./google-preview";

/** A stand-in for Math.random that answers the given numbers in turn, then keeps answering the last. */
function sequence(...values: number[]): () => number {
  let next = 0;
  return () => values[next++] ?? values[values.length - 1]!;
}

describe("the preview of a Google sign-in", () => {
  it("is not the page behind the sign-in guard", () => {
    expect(PROFILE_PREVIEW_PATH).toBe("/me/preview");
    expect(PROFILE_PREVIEW_PATH).not.toBe("/me");
  });

  it("names the account from the name it is given", async () => {
    const account = await createGooglePreview("  Ada Lovelace ", { random: () => 0 });
    expect(account.fullName).toBe("Ada Lovelace");
    expect(account.identity).toEqual({
      displayName: "Lovelace",
      hashtag: "Ada100",
      accountId: "Lovelace#Ada100",
    });
  });

  it("draws another number while the ID belongs to an account", async () => {
    const asked: string[] = [];
    const isFree = vi.fn(async (displayName: string, hashtag: string) => {
      asked.push(`${displayName}#${hashtag}`);
      return hashtag === "Ada991";
    });

    const account = await createGooglePreview("Ada Lovelace", { random: sequence(0, 0.5, 0.99), isFree });

    expect(account.identity.hashtag).toBe("Ada991");
    expect(asked).toEqual(["Lovelace#Ada550", "Lovelace#Ada991"]);
  });

  it("keeps the last draw when every number is taken, and when the question cannot be asked", async () => {
    const taken = await createGooglePreview("Ada Lovelace", {
      random: sequence(0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.9),
      isFree: async () => false,
    });
    expect(taken.identity.hashtag).toBe("Ada550");

    const unanswered = await createGooglePreview("Ada Lovelace", {
      random: sequence(0, 0.9),
      isFree: async () => {
        throw new Error("offline");
      },
    });
    expect(unanswered.identity.hashtag).toBe("Ada910");
  });

  it("does not ask whether the ID is free when it has no way to", async () => {
    const isFree = vi.fn(async () => true);
    const account = await createGooglePreview("Krenko Mob Boss", { random: () => 0.999 });
    expect(account.identity).toEqual({
      displayName: "Boss",
      hashtag: "Krenko999",
      accountId: "Boss#Krenko999",
    });
    expect(isFree).not.toHaveBeenCalled();
  });

  it("rolls a body, a hair and a skin that each differ from the default card, and touches nothing else", () => {
    const card = previewCard(sequence(0, 0, 0));
    expect(CARD_BODIES).toContain(card.body);
    expect(CARD_HAIRS).toContain(card.hair);
    expect(CARD_SKINS).toContain(card.skin);
    expect(card.body).not.toBe(DEFAULT_PLAYER_CARD.body);
    expect(card.hair).not.toBe(DEFAULT_PLAYER_CARD.hair);
    expect(card.skin).not.toBe(DEFAULT_PLAYER_CARD.skin);
    expect(card).toEqual({ ...DEFAULT_PLAYER_CARD, body: card.body, hair: card.hair, skin: card.skin });
  });

  it("keeps the account in the tab, and forgets what is no longer shaped like one", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });

    try {
      const account = await createGooglePreview("Ada Lovelace", { random: () => 0 });
      saveGooglePreview(account);
      expect(loadGooglePreview()).toEqual(account);

      store.set(
        "mtgpod:google-preview",
        JSON.stringify({ ...account, card: { ...account.card, body: "no-such-body" } }),
      );
      expect(loadGooglePreview()).toBeNull();

      store.set("mtgpod:google-preview", "{not json");
      expect(loadGooglePreview()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("works with no tab to keep it in", () => {
    expect(loadGooglePreview()).toBeNull();
    expect(() => saveGooglePreview({ fullName: "", identity: { displayName: "", hashtag: "", accountId: "#" }, card: DEFAULT_PLAYER_CARD })).not.toThrow();
  });
});
