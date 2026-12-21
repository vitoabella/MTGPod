import { describe, expect, it } from "vitest";

import {
  compareRanked,
  defaultStatisticsSeason,
  readRankSort,
  readSeasonParam,
  seasonIsKnown,
  type RankedRecord,
} from "@/lib/statistics-view";

const row = (name: string, wins: number, games: number, score: number): RankedRecord => ({
  name,
  wins,
  games,
  rate: games === 0 ? 0 : wins / games,
  score,
});

// Sam has the longer record; Alex the perfect short one, which the Wilson score ranks lower.
const sam = row("Sam", 5, 12, 0.3);
const alex = row("Alex", 1, 1, 0.2);
const maya = row("Maya", 5, 8, 0.45);
const rows = [alex, sam, maya];

const names = (sort: Parameters<typeof compareRanked>[0]) => [...rows].sort(compareRanked(sort)).map((line) => line.name);

describe("the ranked boards' sorts", () => {
  it("rank by the Wilson score by default", () => {
    expect(names("score")).toEqual(["Maya", "Sam", "Alex"]);
    expect(readRankSort(null)).toBe("score");
    expect(readRankSort("sideways")).toBe("score");
  });

  it("put the figure asked for first, most first", () => {
    expect(names("wins")).toEqual(["Maya", "Sam", "Alex"]);
    expect(names("games")).toEqual(["Sam", "Maya", "Alex"]);
    expect(names("rate")).toEqual(["Alex", "Maya", "Sam"]);
    expect(names("name")).toEqual(["Alex", "Maya", "Sam"]);
  });

  it("settles a tie on the figure by the ranking, not by the order the rows arrived in", () => {
    // Maya and Sam both won five: the Wilson score puts Maya's shorter, stronger record first.
    const wonFive = [sam, maya].sort(compareRanked("wins"));
    expect(wonFive.map((line) => line.name)).toEqual(["Maya", "Sam"]);
  });
});

describe("the season an address names", () => {
  it("accepts every season together, and a season id", () => {
    expect(readSeasonParam("all")).toBe("all");
    expect(readSeasonParam("2027-09")).toBe("2027-09");
  });

  it("treats anything else as no choice", () => {
    expect(readSeasonParam(null)).toBeNull();
    expect(readSeasonParam("")).toBeNull();
    expect(readSeasonParam("soon")).toBeNull();
    expect(readSeasonParam("2027-13")).toBeNull();
  });
});

describe("the season the page opens on", () => {
  const now = new Date(2027, 11, 16);
  const seasons = [{ seasonId: "2027-05" }, { seasonId: "2027-09" }];

  it("is the running season when the pod has played in it", () => {
    expect(defaultStatisticsSeason({ seasons }, now)).toBe("2027-09");
  });

  it("is the pod's most recent season when the pod has not played in the running one", () => {
    expect(defaultStatisticsSeason({ seasons: [{ seasonId: "2027-05" }, { seasonId: "2027-01" }] }, now)).toBe("2027-05");
  });

  it("is every season together for a pod without games", () => {
    expect(defaultStatisticsSeason({ seasons: [] }, now)).toBe("all");
  });

  it("knows which seasons the figures can be drawn for", () => {
    expect(seasonIsKnown({ seasons }, "all")).toBe(true);
    expect(seasonIsKnown({ seasons }, "2027-05")).toBe(true);
    expect(seasonIsKnown({ seasons }, "2027-01")).toBe(false);
  });
});
