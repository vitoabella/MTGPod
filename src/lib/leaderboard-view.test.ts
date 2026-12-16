import { describe, expect, it } from "vitest";

import {
  LEADERBOARD_MIN_GAMES,
  formatPointsPerPlayer,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
} from "./leaderboard-view";

describe("leaderboard arithmetic", () => {
  it("prints whole and one-decimal points per player", () => {
    expect(formatPointsPerPlayer(12)).toBe("12");
    expect(formatPointsPerPlayer(12.5)).toBe("12.5");
    expect(formatPointsPerPlayer(12.54)).toBe("12.5");
    expect(formatPointsPerPlayer(Number.NaN)).toBe("0");
  });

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
