import { describe, expect, it } from "vitest";

import { RANKING_HINT, STANDINGS_NAME, standingsCaption } from "./standings-view";

describe("the standings board's wording", () => {
  it("is called the Leaderboard", () => {
    expect(STANDINGS_NAME).toBe("Leaderboard");
  });

  it("names the table's period for a screen reader", () => {
    expect(standingsCaption(false)).toBe("Leaderboard for this season");
    expect(standingsCaption(true)).toBe("Leaderboard for every season");
  });

  it("explains the ranking in two sentences that name the Wilson score", () => {
    const sentences = RANKING_HINT.match(/[^.!?]+[.!?]/g) ?? [];

    expect(sentences).toHaveLength(2);
    expect(RANKING_HINT).toMatch(/Wilson score/);
    expect(RANKING_HINT).toMatch(/short record/);
    expect(RANKING_HINT).not.toMatch(/high scores/i);
  });
});
