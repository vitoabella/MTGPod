import { describe, expect, it } from "vitest";

import { moreTrophiesCount, moreTrophiesLabel, podTrophyCount } from "./pod-trophy-badges";
import type { TrophyState } from "@shared/api";

function award(owner: TrophyState["owner"], trophyId: string): TrophyState {
  return {
    trophyId,
    owner,
    playerId: owner === "player" ? "sam" : null,
    tier: 0,
    points: 100,
    earnedAt: "2026-12-14T22:00:00.000Z",
    fromArchive: false,
  };
}

describe("the badges beside a pod's name", () => {
  it("counts the pod's own trophies, never its players'", () => {
    expect(
      podTrophyCount([
        award("pod", "rule-0"),
        award("pod", "the-99"),
        award("player", "first-win"),
        award("player", "grinder"),
      ]),
    ).toBe(2);
    expect(podTrophyCount([])).toBe(0);
  });

  it("counts the pod's own trophies beyond the three shown", () => {
    expect(moreTrophiesCount(3, 13)).toBe(10);
    expect(moreTrophiesCount(3, 3)).toBe(0);
    expect(moreTrophiesCount(3, 2)).toBe(0);
  });

  it("names the placeholder with what it counts and where it leads", () => {
    expect(moreTrophiesLabel(12)).toBe("12 more trophies. Go to the trophy room");
    expect(moreTrophiesLabel(1)).toBe("1 more trophy. Go to the trophy room");
  });
});
