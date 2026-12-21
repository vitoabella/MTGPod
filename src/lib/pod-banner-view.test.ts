import { describe, expect, it } from "vitest";

import { DEFAULT_PLAYER_CARD, type PodAccess } from "@shared/api";

import { canSetPodBanner, podBannerFigures } from "./pod-banner-view";

const SKIN = { accent: "gold", pattern: "grid" } as const;

describe("who stands in a pod's banner", () => {
  it("gives every roster name a place, in roster order, as its account's character or a shadow", () => {
    const card = { ...DEFAULT_PLAYER_CARD, body: "broad" as const, hair: "spiky" as const, skin: "green" as const };
    const figures = podBannerFigures(
      [
        {
          id: "a",
          name: "Alex",
          commander: null,
 decks: [],
          claimed: true,
          tagline: null,
          accent: "red",
          card,
          progress: null,
        },
        { id: "j", name: "Jordan", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null },
        // A claimed name carries the default card until its account saves one, and stands as its character.
        {
          id: "m",
          name: "Maya",
          commander: null,
 decks: [],
          claimed: true,
          tagline: null,
          accent: null,
          card: DEFAULT_PLAYER_CARD,
          progress: null,
        },
      ],
      SKIN,
    );

    expect(figures).toEqual([
      { name: "Alex", avatar: { body: "broad", hair: "spiky", skin: "green" }, accent: "red" },
      { name: "Jordan", avatar: null, accent: "gold" },
      { name: "Maya", avatar: { body: "sturdy", hair: "short", skin: "light" }, accent: "gold" },
    ]);
  });
});

describe("who may set a pod's banner", () => {
  const access = (overrides: Partial<PodAccess>): PodAccess => ({
    isOwner: false,
    canRecord: false,
    canClaim: false,
    canViewGames: true,
    role: null,
    user: null,
    playerId: null,
    hiddenFromBoard: false,
    deletesAtOnce: false,
    ...overrides,
  });

  it("lets in an account with a role, a claimed name or the owner key", () => {
    expect(canSetPodBanner(access({ role: "member" }))).toBe(true);
    expect(canSetPodBanner(access({ role: "recorder" }))).toBe(true);
    expect(canSetPodBanner(access({ role: "owner" }))).toBe(true);
    expect(canSetPodBanner(access({ isOwner: true }))).toBe(true);
    expect(canSetPodBanner(access({ playerId: "claimed-name" }))).toBe(true);
  });

  it("keeps out a visitor and an account with no place in the pod", () => {
    expect(canSetPodBanner(access({}))).toBe(false);
    expect(canSetPodBanner(access({ user: { id: "u", email: "u@example.com", name: "U" } }))).toBe(false);
  });
});
