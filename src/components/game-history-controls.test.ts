import { describe, expect, it } from "vitest";

import { activeFilterCount, stepTurn } from "./game-history-controls";
import { DEFAULT_HISTORY_CHOICES } from "@/lib/game-history-view";
import { LIMITS } from "@shared/api";

describe("the Filters count", () => {
  it("counts only the choices inside the panel", () => {
    expect(activeFilterCount(DEFAULT_HISTORY_CHOICES)).toBe(0);
    expect(activeFilterCount({ ...DEFAULT_HISTORY_CHOICES, query: "sol", sort: "oldest" })).toBe(0);
    expect(activeFilterCount({ ...DEFAULT_HISTORY_CHOICES, playerId: "sam" })).toBe(1);
    expect(
      activeFilterCount({
        ...DEFAULT_HISTORY_CHOICES,
        season: { kind: "all" },
        minTurn: 3,
        maxTurn: 9,
      }),
    ).toBe(2);
    expect(
      activeFilterCount({
        ...DEFAULT_HISTORY_CHOICES,
        winnerId: "sam",
        winnerCommanderId: "krenko",
        commanderId: "krenko",
        minOneSidedness: 2,
        maxOneSidedness: 4,
      }),
    ).toBe(5);
  });
});

describe("the turn number fields", () => {
  it("steps up from empty to the shared floor and stops at the ceiling", () => {
    expect(stepTurn(null, 1)).toBe(LIMITS.turnCountMin);
    expect(stepTurn(4, 1)).toBe(5);
    expect(stepTurn(LIMITS.turnCountMax, 1)).toBe(LIMITS.turnCountMax);
  });

  it("steps down to empty below the floor", () => {
    expect(stepTurn(null, -1)).toBeNull();
    expect(stepTurn(5, -1)).toBe(4);
    expect(stepTurn(LIMITS.turnCountMin, -1)).toBeNull();
  });
});
