import { describe, expect, it } from "vitest";

import type { LeaderboardEntry } from "@shared/api";

import {
  LEADERBOARD_MIN_GAMES,
  PODS_BOARD_NAME,
  TIER_HINT,
  boardCaption,
  leaderboardEmptyNote,
  leaderboardScopeLabel,
  placeInTier,
  podsInTier,
  podsOffTheBoard,
  tierCounts,
  tierGroups,
  tierProgressText,
  tierRanks,
  yourRankedPod,
} from "./leaderboard-view";

function entry(slug: string, points: number, rank: number): LeaderboardEntry {
  return {
    rank,
    pod: {
      slug,
      name: slug.replace(/^./, (letter) => letter.toUpperCase()),
      tagline: null,
      isPrivate: false,
      seasonIds: [],
      skin: { accent: "gold", pattern: "grid" },
      banner: { scene: "void" },
      timeZone: "UTC",
    },
    points,
    games: 12,
    players: 4,
    trophies: 5,
  };
}

/** A small board in rank order: three tiers, with a tie inside the middle one. */
const BOARD: LeaderboardEntry[] = [
  entry("hall", 60000, 1),
  entry("fast", 20000, 2),
  entry("club", 7000, 3),
  entry("value", 1500, 4),
  entry("town", 1500, 4),
  entry("deck", 900, 6),
  entry("lgs", 500, 7),
  entry("quiet", 0, 8),
];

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

  it("explains the ladder in the Tier hint, in plain words", () => {
    expect(TIER_HINT).toMatch(/100 points/);
    expect(TIER_HINT).toMatch(/twice as wide/);
    expect(TIER_HINT).toMatch(/open/);
  });

  it("captions the table with the period and the tier on show", () => {
    expect(boardCaption("All time", null)).toBe("Pods ranked by their trophy points, all time");
    expect(boardCaption("Sep–Dec 2026", tierGroups(BOARD)[0]!.tier)).toBe(
      "Pods in Tier 11 · Hall of Fame, sep–dec 2026, ranked by their trophy points",
    );
  });
});

describe("the board cut into tiers", () => {
  it("groups the pods by tier, highest tier first, keeping the board's order inside each", () => {
    const groups = tierGroups(BOARD);
    expect(groups.map((group) => group.tier.tier)).toEqual([11, 9, 8, 5, 4, 1]);
    expect(groups.map((group) => group.tier.title)).toEqual([
      "Hall of Fame",
      "Fast Mana",
      "Extra Turns Club",
      "Value Town",
      "LGS Night",
      "Kitchen Table",
    ]);
    expect(groups.map((group) => group.entries.map((pod) => pod.pod.slug))).toEqual([
      ["hall"],
      ["fast"],
      ["club"],
      ["value", "town", "deck"],
      ["lgs"],
      ["quiet"],
    ]);
  });

  it("counts the pods in each tier", () => {
    expect(tierCounts(BOARD).map(({ tier, pods }) => [tier.tier, pods])).toEqual([
      [11, 1],
      [9, 1],
      [8, 1],
      [5, 3],
      [4, 1],
      [1, 1],
    ]);
    expect(podsInTier(BOARD, 5).map((pod) => pod.pod.slug)).toEqual(["value", "town", "deck"]);
    expect(podsInTier(BOARD, 2)).toEqual([]);
  });

  it("places each pod among the pods of its own tier, with a shared place for a tie", () => {
    const ranks = tierRanks(BOARD);
    expect(ranks.get("value")).toBe(1);
    expect(ranks.get("town")).toBe(1);
    expect(ranks.get("deck")).toBe(3);
    expect(ranks.get("lgs")).toBe(1);
    expect(placeInTier(BOARD, "deck")).toEqual({ rank: 3, of: 3 });
    expect(placeInTier(BOARD, "hall")).toEqual({ rank: 1, of: 1 });
    expect(placeInTier(BOARD, "nobody")).toBeNull();
  });

  it("finds the account's own pod by the order My profile lists its pods", () => {
    expect(yourRankedPod(BOARD, ["mine", "deck", "lgs"])?.pod.slug).toBe("deck");
    expect(yourRankedPod(BOARD, ["lgs", "deck"])?.pod.slug).toBe("lgs");
    expect(yourRankedPod(BOARD, ["mine"])).toBeNull();
    expect(yourRankedPod(BOARD, [])).toBeNull();
  });

  it("sets a pod the administrator hid apart from the pods that are not on the board yet", () => {
    const memberships = [
      { pod: { slug: "mine", name: "Mine" }, hiddenFromBoard: false },
      { pod: { slug: "hidden", name: "Hidden Pod" }, hiddenFromBoard: true },
      { pod: { slug: "young", name: "Young Pod" }, hiddenFromBoard: false },
    ];

    expect(podsOffTheBoard(memberships, new Set(["mine"]))).toEqual({
      hidden: ["Hidden Pod"],
      notYet: ["Young Pod"],
    });
    // A pod is named only when it is off the board; which group is decided by the hidden mark.
    expect(podsOffTheBoard(memberships, new Set(["hidden"]))).toEqual({
      hidden: [],
      notYet: ["Mine", "Young Pod"],
    });
    expect(podsOffTheBoard(memberships, new Set(["mine", "hidden", "young"]))).toEqual({ hidden: [], notYet: [] });
    expect(podsOffTheBoard([], new Set())).toEqual({ hidden: [], notYet: [] });
  });

  it("says how many points remain to the next tier, or that the top tier is reached", () => {
    expect(tierProgressText(1540)).toBe("60 points to Tier 6 · Deck Techs");
    expect(tierProgressText(1599)).toBe("1 point to Tier 6 · Deck Techs");
    expect(tierProgressText(180)).toBe("20 points to Tier 3 · The Regulars");
    expect(tierProgressText(51200)).toBe("Top tier");
    expect(tierProgressText(999999)).toBe("Top tier");
  });
});
