import { describe, expect, it } from "vitest";

import type { LeaderboardEntry, LeaderboardResponse } from "@shared/api";

import { boardMovement, movementMarkText, placesGained, preferMovement, readBoardMovement, standingOf } from "./board-movement";

function board(
  scope: "all" | "season",
  rows: readonly [slug: string, name: string, points: number][],
): LeaderboardResponse {
  const sorted = [...rows].sort((first, second) => second[2] - first[2] || first[1].localeCompare(second[1]));
  let rank = 0;
  let previous: number | null = null;
  const pods: LeaderboardEntry[] = sorted.map(([slug, name, points], index) => {
    if (points !== previous) {
      rank = index + 1;
      previous = points;
    }
    return {
      rank,
      pod: { slug, name, tagline: null, isPrivate: false, seasonIds: [], skin: { accent: "gold", pattern: "grid" }, banner: { scene: "void" }, timeZone: "UTC" },
      points,
      games: 10,
      players: 4,
      trophies: 3,
    };
  });
  return { scope, seasonId: scope === "season" ? "2026-09" : null, pods };
}

const BEFORE = board("season", [
  ["alpha", "Alpha Pod", 900],
  ["bravo", "Bravo Pod", 700],
  ["mine", "Thursday Night Pod", 650],
  ["delta", "Delta Pod", 400],
]);

describe("a save that moves a pod up the board", () => {
  it("is a climb when the pod's points grew and its place rose inside its tier", () => {
    const after = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 750],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "mine");
    expect(movement).toMatchObject({ scope: "season", seasonId: "2026-09", slug: "mine", kind: "climb", gained: 100 });
    expect(movement?.from).toEqual({ rank: 3, points: 650, tier: 4 });
    expect(movement?.to).toEqual({ rank: 2, points: 750, tier: 4 });
    expect(movement?.passed).toEqual([{ slug: "bravo", name: "Bravo Pod", points: 700 }]);
    expect(placesGained(movement!)).toBe(1);
  });

  it("is a promotion when the pod rose into a higher tier", () => {
    const after = board("season", [
      ["mine", "Thursday Night Pod", 3300],
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "mine");
    expect(movement?.kind).toBe("promotion");
    expect(movement?.from?.tier).toBe(4);
    expect(movement?.to.tier).toBe(7);
    expect(movement?.passed.map((pod) => pod.slug)).toEqual(["alpha", "bravo"]);
  });

  it("is a debut when the pod was not on the board before", () => {
    const after = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 700],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "delta");
    expect(movement).toBeNull();

    const fresh = board("all", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 500],
    ]);
    const empty = board("all", [["alpha", "Alpha Pod", 900]]);
    const debut = boardMovement(empty, fresh, "mine");
    expect(debut).toMatchObject({ kind: "debut", from: null, gained: 500, passed: [] });
    expect(debut?.to).toEqual({ rank: 2, points: 500, tier: 4 });
  });

  it("is nothing when the points grew but the place stayed or fell", () => {
    const samePlace = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 700],
      ["mine", "Thursday Night Pod", 660],
      ["delta", "Delta Pod", 400],
    ]);
    expect(boardMovement(BEFORE, samePlace, "mine")).toBeNull();

    const fell = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 2000],
      ["delta", "Delta Pod", 1000],
      ["mine", "Thursday Night Pod", 700],
    ]);
    expect(boardMovement(BEFORE, fell, "mine")).toBeNull();
  });

  it("is nothing when the points did not grow, when a board is missing, or when the pod is still unranked", () => {
    const lower = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 600],
      ["bravo", "Bravo Pod", 590],
      ["delta", "Delta Pod", 400],
    ]);
    expect(boardMovement(BEFORE, lower, "mine")).toBeNull();
    expect(boardMovement(null, lower, "mine")).toBeNull();
    expect(boardMovement(BEFORE, null, "mine")).toBeNull();
    expect(boardMovement(BEFORE, BEFORE, "unranked")).toBeNull();
  });

  it("passes only pods that stood above the mover before", () => {
    // Echo arrives on the board above Delta at the same time; Delta never stood above the mover.
    const after = board("season", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 750],
      ["echo", "Echo Pod", 700],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "mine");
    expect(movement?.passed.map((pod) => pod.slug)).toEqual(["bravo"]);
    expect(standingOf(after, "echo")).toEqual({ rank: 3, points: 700, tier: 4 });
    expect(standingOf(after, "nobody")).toBeNull();
  });
});

describe("choosing the board to play", () => {
  const climb = boardMovement(
    BEFORE,
    board("all", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 750],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]),
    "mine",
  );
  const longerClimb = boardMovement(
    board("season", [
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 880],
      ["echo", "Echo Pod", 860],
      ["mine", "Thursday Night Pod", 850],
      ["delta", "Delta Pod", 400],
    ]),
    board("season", [
      ["alpha", "Alpha Pod", 900],
      ["mine", "Thursday Night Pod", 890],
      ["bravo", "Bravo Pod", 880],
      ["echo", "Echo Pod", 860],
      ["delta", "Delta Pod", 400],
    ]),
    "mine",
  );
  const promotion = boardMovement(
    BEFORE,
    board("all", [
      ["mine", "Thursday Night Pod", 3300],
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]),
    "mine",
  );

  it("prefers a promotion or a debut over a climb", () => {
    expect(climb?.kind).toBe("climb");
    expect(promotion?.kind).toBe("promotion");
    expect(preferMovement([climb, promotion])).toBe(promotion);
    expect(preferMovement([promotion, climb])).toBe(promotion);
  });

  it("prefers the longer climb, and all time when two climbs are the same", () => {
    expect(placesGained(longerClimb!)).toBe(2);
    expect(preferMovement([climb, longerClimb])).toBe(longerClimb);
    const seasonClimb = boardMovement(
      BEFORE,
      board("season", [
        ["alpha", "Alpha Pod", 900],
        ["mine", "Thursday Night Pod", 750],
        ["bravo", "Bravo Pod", 700],
        ["delta", "Delta Pod", 400],
      ]),
      "mine",
    );
    expect(preferMovement([seasonClimb, climb])).toBe(climb);
  });

  it("plays nothing when nothing moved", () => {
    expect(preferMovement([null, null])).toBeNull();
    expect(preferMovement([])).toBeNull();
  });
});

describe("the hand-off between pages", () => {
  const movement = boardMovement(
    BEFORE,
    board("season", [
      ["mine", "Thursday Night Pod", 750],
      ["alpha", "Alpha Pod", 900],
      ["bravo", "Bravo Pod", 700],
      ["delta", "Delta Pod", 400],
    ]),
    "mine",
  );

  it("reads a movement out of the router's location state", () => {
    const read = readBoardMovement({ movement });
    expect(read).toEqual(movement);
    expect(readBoardMovement({ movement: { ...movement, kind: "debut", from: null, passed: [] } })).toMatchObject({
      kind: "debut",
      from: null,
    });
  });

  it("ignores a state that carries no trustworthy movement", () => {
    expect(readBoardMovement(null)).toBeNull();
    expect(readBoardMovement(undefined)).toBeNull();
    expect(readBoardMovement({})).toBeNull();
    expect(readBoardMovement({ movement: "climb" })).toBeNull();
    expect(readBoardMovement({ movement: { ...movement, scope: "week" } })).toBeNull();
    expect(readBoardMovement({ movement: { ...movement, to: { rank: 0, points: 1, tier: 1 } } })).toBeNull();
    expect(readBoardMovement({ movement: { ...movement, kind: "debut" } })).toBeNull();
    expect(readBoardMovement({ movement: { ...movement, gained: -5 } })).toBeNull();
    expect(readBoardMovement({ movement: { ...movement, passed: "alpha" } })).toMatchObject({ passed: [] });
  });

  it("names the change in the board's own words", () => {
    expect(movementMarkText(movement!)).toBe("Up 1 place");
    expect(movementMarkText({ kind: "climb", from: { rank: 9, points: 1, tier: 1 }, to: { rank: 4, points: 2, tier: 1 } })).toBe(
      "Up 5 places",
    );
    expect(
      movementMarkText({ kind: "promotion", from: { rank: 2, points: 1, tier: 1 }, to: { rank: 1, points: 2, tier: 3 } }),
    ).toBe("Promoted to Tier 3");
    expect(movementMarkText({ kind: "debut", from: null, to: { rank: 1, points: 2, tier: 3 } })).toBe("On the board");
  });
});
