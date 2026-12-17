import { describe, expect, it } from "vitest";

import {
  POINTS_PER_LEVEL,
  TITLE_LADDER,
  levelFor,
  pointsToNextLevel,
  progressFor,
  titleFor,
} from "./level";

describe("level from experience", () => {
  it("counts 100 points to a level, from level 1 at nothing", () => {
    expect(POINTS_PER_LEVEL).toBe(100);
    expect(levelFor(0)).toBe(1);
    expect(levelFor(1)).toBe(1);
    expect(levelFor(99)).toBe(1);
    expect(levelFor(100)).toBe(2);
    expect(levelFor(199)).toBe(2);
    expect(levelFor(2300)).toBe(24);
  });

  it("never goes below level 1, even for a strange number", () => {
    expect(levelFor(-50)).toBe(1);
    expect(levelFor(Number.NaN)).toBe(1);
    expect(levelFor(12.9)).toBe(1);
  });
});

describe("title from level", () => {
  it("names each decade of levels", () => {
    expect(titleFor(1)).toBe("Precon Pilot");
    expect(titleFor(9)).toBe("Precon Pilot");
    expect(titleFor(10)).toBe("Netdecker");
    expect(titleFor(19)).toBe("Netdecker");
    expect(titleFor(20)).toBe("EDHRec Gamer");
    expect(titleFor(29)).toBe("EDHRec Gamer");
    expect(titleFor(30)).toBe("Scryfall Doomscroller");
    expect(titleFor(39)).toBe("Scryfall Doomscroller");
  });

  it("keeps the last title above the decided levels", () => {
    expect(titleFor(40)).toBe("Scryfall Doomscroller");
    expect(titleFor(120)).toBe("Scryfall Doomscroller");
  });

  it("keeps the ladder one small table, in level order", () => {
    expect(TITLE_LADDER.map((rung) => rung.from)).toEqual([1, 10, 20, 30]);
    expect(TITLE_LADDER[0]?.from).toBe(1);
  });

  it("reads a level below one as the first rung", () => {
    expect(titleFor(0)).toBe("Precon Pilot");
    expect(titleFor(-3)).toBe("Precon Pilot");
  });
});

describe("how much is left to the next level", () => {
  it("asks for the rest of the hundred", () => {
    expect(pointsToNextLevel(0)).toBe(100);
    expect(pointsToNextLevel(1)).toBe(99);
    expect(pointsToNextLevel(99)).toBe(1);
    expect(pointsToNextLevel(100)).toBe(100);
    expect(pointsToNextLevel(2300)).toBe(100);
    expect(pointsToNextLevel(2350)).toBe(50);
  });
});

describe("what a claimed name carries", () => {
  it("puts the ID, the experience, the level, the title and the card's facts together", () => {
    expect(
      progressFor(2300, {
        accountId: "Priya#the_Archivist",
        displayName: "Priya",
        games: 61,
        wins: 19,
        trophies: 7,
      }),
    ).toEqual({
      accountId: "Priya#the_Archivist",
      points: 2300,
      level: 24,
      title: "EDHRec Gamer",
      toNextLevel: 100,
      displayName: "Priya",
      games: 61,
      wins: 19,
      trophies: 7,
    });
  });

  it("has a level even before the account has an ID, with an empty record behind it", () => {
    const progress = progressFor(0, {
      accountId: null,
      displayName: "",
      games: 0,
      wins: 0,
      trophies: 0,
    });
    expect(progress).toEqual({
      accountId: null,
      points: 0,
      level: 1,
      title: "Precon Pilot",
      toNextLevel: 100,
      displayName: "",
      games: 0,
      wins: 0,
      trophies: 0,
    });
  });
});
