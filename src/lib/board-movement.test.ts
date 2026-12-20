import { describe, expect, it } from "vitest";

import type { LeaderboardEntry, LeaderboardResponse } from "@shared/api";

import { boardMovement, movementMarkText, placesGained, preferMovement, readBoardMovement, standingOf } from "./board-movement";

function board(scope: "all" | "season", rows: readonly [name: string, points: number][]): LeaderboardResponse {
  const sorted = [...rows].sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]));
  let rank = 0;
  let previous: number | null = null;
  const pods: LeaderboardEntry[] = sorted.map(([name, points], index) => {
    if (points !== previous) {
      rank = index + 1;
      previous = points;
    }
    return {
      rank,
      pod: { name, tagline: null, isPrivate: false, seasonIds: [], skin: { accent: "gold", pattern: "grid" }, banner: { scene: "void" }, timeZone: "UTC", deletion: null },
      points,
      games: 10,
      players: 4,
      trophies: 3,
    };
  });
  return { scope, seasonId: scope === "season" ? "2026-09" : null, pods };
}

const BEFORE = board("season", [
  ["Alpha#Pod", 900],
  ["Bravo#Pod", 700],
  ["Thursday_Night#Pod", 650],
  ["Delta#Pod", 400],
]);

describe("a save that moves a pod up the board", () => {
  it("is a climb when the pod's points grew and its place rose inside its tier", () => {
    const after = board("season", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 750],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "Thursday_Night#Pod");
    expect(movement).toMatchObject({ scope: "season", seasonId: "2026-09", name: "Thursday_Night#Pod", kind: "climb", gained: 100 });
    expect(movement?.from).toEqual({ rank: 3, points: 650, tier: 4 });
    expect(movement?.to).toEqual({ rank: 2, points: 750, tier: 4 });
    expect(movement?.passed).toEqual([{ name: "Bravo#Pod", points: 700 }]);
    expect(placesGained(movement!)).toBe(1);
  });

  it("is a promotion when the pod rose into a higher tier", () => {
    const after = board("season", [
      ["Thursday_Night#Pod", 3300],
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "Thursday_Night#Pod");
    expect(movement?.kind).toBe("promotion");
    expect(movement?.from?.tier).toBe(4);
    expect(movement?.to.tier).toBe(7);
    expect(movement?.passed.map((pod) => pod.name)).toEqual(["Alpha#Pod", "Bravo#Pod"]);
  });

  it("is a debut when the pod was not on the board before", () => {
    const after = board("season", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 700],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "Delta#Pod");
    expect(movement).toBeNull();

    const fresh = board("all", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 500],
    ]);
    const empty = board("all", [["Alpha#Pod", 900]]);
    const debut = boardMovement(empty, fresh, "Thursday_Night#Pod");
    expect(debut).toMatchObject({ kind: "debut", from: null, gained: 500, passed: [] });
    expect(debut?.to).toEqual({ rank: 2, points: 500, tier: 4 });
  });

  it("is nothing when the points grew but the place stayed or fell", () => {
    const samePlace = board("season", [
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 700],
      ["Thursday_Night#Pod", 660],
      ["Delta#Pod", 400],
    ]);
    expect(boardMovement(BEFORE, samePlace, "Thursday_Night#Pod")).toBeNull();

    const fell = board("season", [
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 2000],
      ["Delta#Pod", 1000],
      ["Thursday_Night#Pod", 700],
    ]);
    expect(boardMovement(BEFORE, fell, "Thursday_Night#Pod")).toBeNull();
  });

  it("is nothing when the points did not grow, when a board is missing, or when the pod is still unranked", () => {
    const lower = board("season", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 600],
      ["Bravo#Pod", 590],
      ["Delta#Pod", 400],
    ]);
    expect(boardMovement(BEFORE, lower, "Thursday_Night#Pod")).toBeNull();
    expect(boardMovement(null, lower, "Thursday_Night#Pod")).toBeNull();
    expect(boardMovement(BEFORE, null, "Thursday_Night#Pod")).toBeNull();
    expect(boardMovement(BEFORE, BEFORE, "unranked")).toBeNull();
  });

  it("passes only pods that stood above the mover before", () => {
    // Echo arrives on the board above Delta at the same time; Delta never stood above the mover.
    const after = board("season", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 750],
      ["Echo#Pod", 700],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]);
    const movement = boardMovement(BEFORE, after, "Thursday_Night#Pod");
    expect(movement?.passed.map((pod) => pod.name)).toEqual(["Bravo#Pod"]);
    expect(standingOf(after, "Echo#Pod")).toEqual({ rank: 3, points: 700, tier: 4 });
    expect(standingOf(after, "nobody")).toBeNull();
  });
});

describe("choosing the board to play", () => {
  const climb = boardMovement(
    BEFORE,
    board("all", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 750],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]),
    "Thursday_Night#Pod",
  );
  const longerClimb = boardMovement(
    board("season", [
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 880],
      ["Echo#Pod", 860],
      ["Thursday_Night#Pod", 850],
      ["Delta#Pod", 400],
    ]),
    board("season", [
      ["Alpha#Pod", 900],
      ["Thursday_Night#Pod", 890],
      ["Bravo#Pod", 880],
      ["Echo#Pod", 860],
      ["Delta#Pod", 400],
    ]),
    "Thursday_Night#Pod",
  );
  const promotion = boardMovement(
    BEFORE,
    board("all", [
      ["Thursday_Night#Pod", 3300],
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]),
    "Thursday_Night#Pod",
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
        ["Alpha#Pod", 900],
        ["Thursday_Night#Pod", 750],
        ["Bravo#Pod", 700],
        ["Delta#Pod", 400],
      ]),
      "Thursday_Night#Pod",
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
      ["Thursday_Night#Pod", 750],
      ["Alpha#Pod", 900],
      ["Bravo#Pod", 700],
      ["Delta#Pod", 400],
    ]),
    "Thursday_Night#Pod",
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
    expect(readBoardMovement({ movement: { ...movement, passed: "Alpha#Pod" } })).toMatchObject({ passed: [] });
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
