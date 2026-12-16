import { describe, expect, it } from "vitest";

import {
  awardBadgeLabel,
  awardPoints,
  awardStatesByTrophy,
  formatTrophyPoints,
  gameAwardEvent,
  replayAward,
  trophyCategoryGroups,
  trophyShowcase,
} from "./trophy-view";
import { BUILT_TROPHIES } from "@shared/trophies";
import type { GameRecord, TrophyState } from "@shared/api";

function state(overrides: Partial<TrophyState> = {}): TrophyState {
  return {
    trophyId: "rule-0",
    owner: "pod",
    playerId: null,
    tier: 0,
    points: 100,
    earnedAt: "2026-12-14T22:00:00.000Z",
    fromArchive: false,
    ...overrides,
  };
}

describe("award states", () => {
  it("indexes one state per owner, player and trophy", () => {
    const states = awardStatesByTrophy([
      state(),
      state({ trophyId: "first-win", owner: "player", playerId: "sam" }),
      state({ points: 200, tier: 1 }),
    ]);

    expect(states.size).toBe(2);
    expect(states.get("pod::rule-0")?.points).toBe(200);
    expect(states.get("player:sam:first-win")?.tier).toBe(0);
  });
});

describe("the showcase", () => {
  it("returns only the earned pod trophies, in display order", () => {
    const items = trophyShowcase(
      [
        state({ trophyId: "the-99", tier: 2, points: 800 }),
        state({ trophyId: "rule-0", tier: 0, points: 100 }),
      ],
      "pod",
    );

    expect(items.map((item) => item.definition.id)).toEqual(["rule-0", "the-99"]);
    expect(items[1]).toMatchObject({ tierLabel: "100 games", points: 800 });
    expect(items[1]?.state.tier).toBe(2);
  });

  it("draws no unknown trophy and no unearned one", () => {
    const items = trophyShowcase([state({ trophyId: "not-a-trophy" })], "pod");
    expect(items).toEqual([]);
    expect(trophyShowcase([], "pod")).toEqual([]);
  });

  it("shows only the asked player's player trophies", () => {
    const award = state({ trophyId: "first-win", owner: "player", playerId: "sam" });
    const items = trophyShowcase(
      [award, state({ trophyId: "first-win", owner: "player", playerId: "maya" })],
      "player",
      "sam",
    );
    expect(items.map((item) => item.definition.id)).toEqual(["first-win"]);
    expect(items.every((item) => item.definition.owner === "player")).toBe(true);
  });

  it("keeps the pod's trophies apart from a player's", () => {
    const awards = [
      state({ trophyId: "rule-0" }),
      state({ trophyId: "first-win", owner: "player", playerId: "sam" }),
    ];
    expect(trophyShowcase(awards, "pod").map((item) => item.definition.id)).toEqual(["rule-0"]);
    expect(trophyShowcase(awards, "player", "sam").map((item) => item.definition.id)).toEqual([
      "first-win",
    ]);
  });
});

describe("categories", () => {
  it("groups trophies by category in first-appearance order", () => {
    const groups = trophyCategoryGroups(BUILT_TROPHIES);
    expect(groups[0]?.category).toBe("milestone");
    expect(groups.map((group) => group.label)).toContain("Moments");
    expect(groups.flatMap((group) => group.trophies)).toHaveLength(BUILT_TROPHIES.length);
  });
});

describe("replay and labels", () => {
  it("turns one earned state into one award event", () => {
    const event = replayAward(state({ tier: 1, points: 500, fromArchive: true }), "click-7");
    expect(event).toEqual({
      id: "click-7:pod:pod:rule-0",
      trophyId: "rule-0",
      owner: "pod",
      playerId: null,
      tier: 1,
      points: 500,
      gameId: "",
      earnedAt: "2026-12-14T22:00:00.000Z",
      fromArchive: true,
    });
  });

  it("replays a trophy at its earned step's points", () => {
    expect(replayAward(state({ points: 0 })).points).toBe(100);
  });

  it("turns a game's badge into the award the screen plays for that game", () => {
    const game: GameRecord = {
      id: "game-9",
      playedOn: "2026-12-14",
      createdAt: "2026-12-14T22:00:00.000Z",
      winnerId: "sam",
      table: [{ playerId: "sam", commander: null, turnOneSolRing: false }],
      flavor: [],
      howWon: null,
      oneSidedness: null,
      notes: null,
      turnCount: 6,
      bracket: null,
      awards: [],
    };
    const award = { trophyId: "rule-0", owner: "player", playerId: "sam", tier: 0 } as const;

    expect(gameAwardEvent(game, award, 2)).toEqual({
      id: "game-9:player:sam:rule-0:2",
      trophyId: "rule-0",
      owner: "player",
      playerId: "sam",
      tier: 0,
      points: 100,
      gameId: "game-9",
      earnedAt: "2026-12-14T22:00:00.000Z",
      fromArchive: false,
    });
    expect(awardPoints(award)).toBe(100);
    expect(awardPoints({ ...award, trophyId: "not-a-trophy" })).toBe(0);
  });

  it("names a game badge with its step", () => {
    expect(awardBadgeLabel({ trophyId: "rule-0", owner: "pod", playerId: null, tier: 0 })).toBe(
      "Rule 0 · First game",
    );
    expect(awardBadgeLabel({ trophyId: "not-a-trophy", owner: "pod", playerId: null, tier: 0 })).toBe(
      "not-a-trophy",
    );
  });

  it("prints arcade points with separators", () => {
    expect(formatTrophyPoints(0)).toBe("0");
    expect(formatTrophyPoints(1200)).toBe("1,200");
  });
});
