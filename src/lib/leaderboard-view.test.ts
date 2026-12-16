import { describe, expect, it } from "vitest";

import {
  LEADERBOARD_MIN_GAMES,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
} from "./leaderboard-view";

describe("leaderboard wording", () => {
  it("names the scope with the season when the API sent one", () => {
    expect(leaderboardScopeLabel("all", null)).toBe("All time");
    expect(leaderboardScopeLabel("season", "2026-09")).toMatch(/Sep/);
    expect(leaderboardScopeLabel("season", null)).toBe("This season");
  });

  it("explains why the board is short", () => {
    expect(LEADERBOARD_MIN_GAMES).toBe(5);
    expect(leaderboardEmptyNote("all")).toContain("5 games");
    expect(leaderboardEmptyNote("season")).toContain("this season");
  });
});
