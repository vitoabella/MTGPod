import { describe, expect, it } from "vitest";

import type { PodAccess } from "@shared/api";

import { canSetPodBanner, podBannerFigures } from "./pod-banner-view";

const SKIN = { accent: "gold", pattern: "grid" } as const;

describe("who stands in a pod's banner", () => {
  it("gives every roster name a place, in roster order, as its account's character or a shadow", () => {
    const figures = podBannerFigures(
      [
        { id: "a", name: "Alex", commander: null, claimed: true, tagline: null, accent: "red", character: "vampire", progress: null },
        { id: "j", name: "Jordan", commander: null, claimed: false, tagline: null, accent: null, character: null, progress: null },
        // A claimed name whose account has chosen no character yet is a shadow too.
        { id: "m", name: "Maya", commander: null, claimed: true, tagline: null, accent: null, character: null, progress: null },
      ],
      SKIN,
    );

    expect(figures).toEqual([
      { name: "Alex", character: "vampire", accent: "red" },
      { name: "Jordan", character: null, accent: "gold" },
      { name: "Maya", character: null, accent: "gold" },
    ]);
  });
});

describe("who may set a pod's banner", () => {
  const access = (overrides: Partial<PodAccess>): PodAccess => ({
    isOwner: false,
    canRecord: false,
    canViewGames: true,
    role: null,
    user: null,
    playerId: null,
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
