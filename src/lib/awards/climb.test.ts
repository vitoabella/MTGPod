import { describe, expect, it } from "vitest";

import type { LeaderboardEntry } from "@shared/api";

import type { BoardMovement } from "@/lib/board-movement";

import {
  climbAnnouncement,
  climbHeadline,
  climbScopeText,
  climbSteps,
  climbWindow,
  debutWindow,
  ladderRungs,
  promotionMeta,
} from "./climb";

function entry(name: string, points: number, rank: number): LeaderboardEntry {
  return {
    rank,
    pod: { name, tagline: null, isPrivate: false, seasonIds: [], skin: { accent: "gold", pattern: "grid" }, banner: { scene: "void" }, timeZone: "UTC", deletion: null },
    points,
    games: 20,
    players: 4,
    trophies: 6,
  };
}

/** The board after Thursday_Night#Pod rose from 8th to 2nd with 1,000 more points. */
const AFTER: LeaderboardEntry[] = [
  entry("Alpha#Pod", 6000, 1),
  entry("Thursday_Night#Pod", 3200, 2),
  entry("Bravo#Pod", 3100, 3),
  entry("Charlie#Pod", 3000, 4),
  entry("Delta#Pod", 2900, 5),
  entry("Echo#Pod", 2800, 6),
  entry("Foxtrot#Pod", 2700, 7),
  entry("Golf#Pod", 2600, 8),
  entry("Hotel#Pod", 2500, 9),
  entry("India#Pod", 2400, 10),
];

const movement: BoardMovement = {
  scope: "season",
  seasonId: "2026-09",
  name: "Thursday_Night#Pod",
  kind: "promotion",
  from: { rank: 8, points: 2200, tier: 6 },
  to: { rank: 2, points: 3200, tier: 7 },
  gained: 1000,
  passed: ["Bravo#Pod", "Charlie#Pod", "Delta#Pod", "Echo#Pod", "Foxtrot#Pod", "Golf#Pod"].map((name, index) => ({
    name,
    points: 3100 - index * 100,
  })),
};

describe("the rows a climb draws", () => {
  it("shows the pod below the four nearest pods it passed, with one pod above and one below", () => {
    const window = climbWindow(AFTER, movement);
    expect(window.rows.map((row) => row.key)).toEqual([
      "pod:Alpha#Pod",
      "pod:Bravo#Pod",
      "pod:Charlie#Pod",
      "pod:Delta#Pod",
      "pod:Echo#Pod",
      "more",
      "pod:Thursday_Night#Pod",
      "pod:Hotel#Pod",
    ]);
    expect(window.rows.find((row) => row.kind === "more")).toEqual({ kind: "more", key: "more", count: 2 });
    expect(window.startSlot).toBe(6);
    expect(window.endSlot).toBe(1);
    const mover = window.rows[6];
    expect(mover).toMatchObject({ kind: "pod", mover: true, rank: 8, points: 2200, name: "Thursday_Night#Pod" });
    expect(window.rows[0]).toMatchObject({ kind: "pod", mover: false, rank: 1, points: 6000 });
  });

  it("leaves out the more row and the ends when the climb is short", () => {
    const short: BoardMovement = { ...movement, kind: "climb", from: { rank: 3, points: 3050, tier: 6 }, to: { rank: 2, points: 3200, tier: 7 }, gained: 150, passed: [movement.passed[0]!] };
    expect(climbWindow(AFTER, short).rows.map((row) => row.key)).toEqual(["pod:Alpha#Pod", "pod:Bravo#Pod", "pod:Thursday_Night#Pod", "pod:Charlie#Pod"]);
    expect(climbWindow(AFTER, short)).toMatchObject({ startSlot: 2, endSlot: 1 });

    const toTop: BoardMovement = { ...movement, to: { rank: 1, points: 7000, tier: 8 }, from: { rank: 2, points: 5900, tier: 7 }, gained: 1100, passed: [{ name: "Alpha#Pod", points: 6000 }] };
    const top = climbWindow([entry("Thursday_Night#Pod", 7000, 1), entry("Alpha#Pod", 6000, 2), ...AFTER.slice(2)], toTop);
    expect(top.rows.map((row) => row.key)).toEqual(["pod:Alpha#Pod", "pod:Thursday_Night#Pod", "pod:Bravo#Pod"]);
    expect(top).toMatchObject({ startSlot: 1, endSlot: 0 });
  });

  it("lets the pod climb alone when no board could be read", () => {
    const alone = climbWindow(null, movement);
    expect(alone.rows).toHaveLength(1);
    expect(alone.rows[0]).toMatchObject({ mover: true, rank: 8, points: 2200 });
    expect(alone).toMatchObject({ startSlot: 0, endSlot: 0 });
    expect(climbWindow([], movement).rows).toHaveLength(1);
  });

  it("draws a debut with the pod in its place, one pod above and two below", () => {
    const debut: BoardMovement = { ...movement, kind: "debut", from: null, to: { rank: 3, points: 3000, tier: 7 }, gained: 3000, passed: [] };
    const board = [entry("Alpha#Pod", 6000, 1), entry("Bravo#Pod", 3100, 2), entry("Thursday_Night#Pod", 3000, 3), ...AFTER.slice(3)];
    const window = debutWindow(board, debut);
    expect(window.rows.map((row) => row.key)).toEqual(["pod:Bravo#Pod", "pod:Thursday_Night#Pod", "pod:Charlie#Pod", "pod:Delta#Pod"]);
    expect(window.rows[1]).toMatchObject({ mover: true, rank: 3, points: 3000 });
    expect(window).toMatchObject({ startSlot: 1, endSlot: 1 });
  });
});

describe("the steps of a climb", () => {
  it("shares the points out over the places gained, with the odd points on the last step", () => {
    expect(climbSteps(movement).map((step) => step.points)).toEqual([2366, 2532, 2698, 2864, 3030, 3200]);
    expect(climbSteps(movement).map((step) => step.rank)).toEqual([7, 6, 5, 4, 3, 2]);
    expect(climbSteps(movement).at(-1)).toEqual({ rank: 2, points: 3200 });
  });

  it("takes one step for one place and none for a debut", () => {
    const one: BoardMovement = { ...movement, from: { rank: 3, points: 3100, tier: 7 }, gained: 100 };
    expect(climbSteps(one)).toEqual([{ rank: 2, points: 3200 }]);
    expect(climbSteps({ ...movement, kind: "debut", from: null })).toEqual([]);
  });
});

describe("the promotion ladder", () => {
  it("draws every rung from the tier left to the tier reached", () => {
    expect(ladderRungs(6, 7)).toEqual([{ tier: 6, gap: false }, { tier: 7, gap: false }]);
    expect(ladderRungs(1, 8)).toHaveLength(8);
    expect(ladderRungs(1, 8).every((rung) => !rung.gap)).toBe(true);
  });

  it("keeps three rungs at each end and one gap for a longer rise", () => {
    const rungs = ladderRungs(1, 11);
    expect(rungs).toEqual([
      { tier: 1, gap: false },
      { tier: 2, gap: false },
      { tier: 3, gap: false },
      { tier: 4, gap: false },
      { tier: 5, gap: true },
      { tier: 8, gap: false },
      { tier: 9, gap: false },
      { tier: 10, gap: false },
      { tier: 11, gap: false },
    ]);
    expect(ladderRungs(1, 9)).toHaveLength(9);
    expect(ladderRungs(1, 9).some((rung) => rung.gap)).toBe(false);
  });
});

describe("the climb's words", () => {
  it("names the board, the rise and the new tier", () => {
    expect(climbScopeText(movement, "Sep–Dec 2026")).toBe("This season · Sep–Dec 2026");
    expect(climbScopeText({ ...movement, scope: "all" }, "All time")).toBe("All-time board");
    expect(climbHeadline(movement)).toBe("Up 6 places");
    expect(climbHeadline({ ...movement, from: { rank: 3, points: 1, tier: 6 } })).toBe("Up 1 place");
    expect(climbHeadline({ ...movement, kind: "debut", from: null })).toBe("On the board");
    expect(promotionMeta(movement)).toBe("3,200–6,399 points · Up 6 places");
  });

  it("sums the climb up in one line for a screen reader", () => {
    expect(climbAnnouncement(movement, (value) => `${value}th`)).toBe(
      "Thursday_Night#Pod moved up to 2th on this season's board, with 3,200 points. It passed Bravo#Pod, Charlie#Pod, Delta#Pod, Echo#Pod, Foxtrot#Pod, Golf#Pod. It rose to Tier 7, cEDH Curious.",
    );
    const climb: BoardMovement = { ...movement, kind: "climb", scope: "all", passed: [] };
    expect(climbAnnouncement(climb, (value) => `${value}th`)).toBe(
      "Thursday_Night#Pod moved up to 2th on the all-time board, with 3,200 points.",
    );
    const debut: BoardMovement = { ...movement, kind: "debut", from: null };
    expect(climbAnnouncement(debut, (value) => `${value}th`)).toBe(
      "Thursday_Night#Pod is on the board: 2th on this season's board, with 3,200 points.",
    );
  });
});
