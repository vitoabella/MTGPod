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
import { BUILT_TROPHIES, type TrophyDefinition } from "@shared/trophies";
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
  it("keeps every pod trophy in display order and locks the unearned ones", () => {
    const items = trophyShowcase(BUILT_TROPHIES, [state()], [], "pod");
    const rule = items.find((item) => item.definition.id === "rule-0");
    const the99 = items.find((item) => item.definition.id === "the-99");

    expect(items).toHaveLength(14);
    expect(rule).toMatchObject({ earned: true, locked: false, tierLabel: "First game", points: 100 });
    expect(the99).toMatchObject({ earned: false, locked: true, tierLabel: null, points: 0 });
  });

  it("keeps a switched-off trophy earned but at zero points", () => {
    const item = trophyShowcase(BUILT_TROPHIES, [state()], ["rule-0"], "pod")[0];
    expect(item).toMatchObject({ earned: true, disabled: true, points: 0 });
  });

  it("hides a locked secret trophy behind a bare square", () => {
    const secret: TrophyDefinition = {
      id: "secret-thing",
      name: "Secret Thing",
      owner: "pod",
      category: "moment",
      blurb: "A secret.",
      tiers: [{ label: "Once", points: 100 }],
      secret: true,
      built: true,
    };
    const [item] = trophyShowcase([secret], [], [], "pod");
    expect(item).toMatchObject({ locked: true, secretLocked: true, points: 0 });
  });

  it("shows only the asked player's player trophies", () => {
    const award = state({ trophyId: "first-win", owner: "player", playerId: "sam" });
    const items = trophyShowcase(BUILT_TROPHIES, [award], [], "player", "sam");
    expect(items.find((item) => item.definition.id === "first-win")?.earned).toBe(true);
    expect(items.filter((item) => item.earned)).toHaveLength(1);
    expect(items.every((item) => item.definition.owner === "player")).toBe(true);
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

  it("replays a switched-off trophy at its earned step's points", () => {
    expect(replayAward(state({ points: 0 })).points).toBe(100);
  });

  it("turns a game's badge into the award the screen plays for that game", () => {
    const game: GameRecord = {
      id: "game-9",
      playedOn: "2026-12-14",
      createdAt: "2026-12-14T22:00:00.000Z",
      winnerId: "sam",
      table: [{ playerId: "sam", commander: null }],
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
