import { describe, expect, it } from "vitest";

import {
  LEADERBOARD_MIN_GAMES,
  PODS_BOARD_NAME,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
} from "./leaderboard-view";

describe("the board of pods' wording", () => {
  it("is called Pods, so the word leaderboard stays with a pod's own standings", () => {
    expect(PODS_BOARD_NAME).toBe("Pods");
  });

  it("names the scope with the season when the API sent one", () => {
    expect(leaderboardScopeLabel("all", null)).toBe("All time");
    expect(leaderboardScopeLabel("season", "2026-09")).toMatch(/Sep/);
    expect(leaderboardScopeLabel("season", null)).toBe("This season");
  });

  it("explains why the board is short, without calling itself the leaderboard", () => {
    expect(LEADERBOARD_MIN_GAMES).toBe(5);
    expect(leaderboardEmptyNote("all")).toContain("5 games");
    expect(leaderboardEmptyNote("all")).not.toMatch(/leaderboard/i);
    expect(leaderboardEmptyNote("season")).toContain("this season");
    expect(leaderboardEmptyNote("season")).not.toMatch(/leaderboard/i);
  });
});
