import { describe, expect, it } from "vitest";

import { GAME_BADGE_LIMIT, gameAwardBadges, gameAwardsMoreLabel } from "./game-award-badges";
import type { GameAward } from "@shared/api";

function award(index: number): GameAward {
  return {
    trophyId: `trophy-${index}`,
    owner: index % 2 === 0 ? "pod" : "player",
    playerId: index % 2 === 0 ? null : "sam",
    tier: 0,
  };
}

function awards(count: number): GameAward[] {
  return Array.from({ length: count }, (_, index) => award(index));
}

describe("the badges on a closed game row", () => {
  it("shows four or fewer trophies as they are and hides none", () => {
    for (const count of [0, 1, 2, 3, GAME_BADGE_LIMIT]) {
      const split = gameAwardBadges(awards(count));
      expect(split.shown).toHaveLength(count);
      expect(split.hidden).toHaveLength(0);
      expect(split.shown.map((entry) => entry.trophyId)).toEqual(awards(count).map((entry) => entry.trophyId));
    }
  });

  it("keeps three badges and counts the rest once a game earned more than four", () => {
    const five = gameAwardBadges(awards(5));
    expect(five.shown.map((entry) => entry.trophyId)).toEqual(["trophy-0", "trophy-1", "trophy-2"]);
    expect(five.hidden.map((entry) => entry.trophyId)).toEqual(["trophy-3", "trophy-4"]);

    const eight = gameAwardBadges(awards(8));
    expect(eight.shown).toHaveLength(3);
    expect(eight.hidden).toHaveLength(5);
    expect(eight.hidden.map((entry) => entry.trophyId)).toEqual([
      "trophy-3",
      "trophy-4",
      "trophy-5",
      "trophy-6",
      "trophy-7",
    ]);
  });

  it("never shows more than four badges in total", () => {
    for (const count of [0, 1, 3, 4, 5, 6, 12]) {
      const split = gameAwardBadges(awards(count));
      const badges = split.shown.length + (split.hidden.length > 0 ? 1 : 0);
      expect(badges).toBeLessThanOrEqual(GAME_BADGE_LIMIT);
    }
  });

  it("takes another limit for a row drawn at another size", () => {
    const split = gameAwardBadges(awards(4), 3);
    expect(split.shown).toHaveLength(2);
    expect(split.hidden).toHaveLength(2);
    expect(gameAwardBadges(awards(2), 3).hidden).toHaveLength(0);
  });

  it("names the count with what it stands for and where", () => {
    expect(gameAwardsMoreLabel(1)).toBe("1 more trophy from this game");
    expect(gameAwardsMoreLabel(2)).toBe("2 more trophies from this game");
    expect(gameAwardsMoreLabel(9)).toBe("9 more trophies from this game");
  });
});
