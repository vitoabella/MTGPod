import { describe, expect, it } from "vitest";

import { bracketTenths, cleanBracket, formatBracket, isBracket, lastBracket, nearestBracket, type BracketSource } from "./bracket";

describe("isBracket", () => {
  it("accepts 1.0 to 5.0 in tenths", () => {
    for (const value of [1, 2, 3, 4, 5, 1.1, 2.7, 3.5, 4.9, 5.0]) {
      expect(isBracket(value), String(value)).toBe(true);
    }
  });

  it("refuses anything outside the five or in finer steps", () => {
    for (const value of [0, 0.9, 5.1, 6, 3.55, 2.75, -1]) {
      expect(isBracket(value), String(value)).toBe(false);
    }
    for (const value of [null, undefined, "3", true, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isBracket(value), String(value)).toBe(false);
    }
  });
});

describe("bracket tenths", () => {
  it("counts a bracket in tenths", () => {
    expect(bracketTenths(3)).toBe(30);
    expect(bracketTenths(2.7)).toBe(27);
  });

  it("cleans the floating-point noise of a tenth without changing its value", () => {
    expect(cleanBracket(2.7000000000000003)).toBe(2.7);
    expect(JSON.stringify(cleanBracket(0.1 + 0.2))).toBe("0.3");
    expect(cleanBracket(4)).toBe(4);
  });

  it("writes a whole bracket without a decimal and a tenth with one", () => {
    expect(formatBracket(3)).toBe("3");
    expect(formatBracket(5)).toBe("5");
    expect(formatBracket(2.7)).toBe("2.7");
  });
});

describe("nearestBracket", () => {
  it("counts a bracket toward the whole one it is nearest", () => {
    expect(nearestBracket(2.4)).toBe(2);
    expect(nearestBracket(2.6)).toBe(3);
    expect(nearestBracket(1.1)).toBe(1);
    expect(nearestBracket(4.9)).toBe(5);
  });

  it("counts a dead heat toward the stronger bracket", () => {
    expect(nearestBracket(2.5)).toBe(3);
    expect(nearestBracket(4.5)).toBe(5);
  });
});

describe("lastBracket", () => {
  const game = (id: string, playedOn: string, bracket: number | null, createdAt = `${playedOn}T20:00:00.000Z`): BracketSource => ({
    id,
    playedOn,
    createdAt,
    bracket,
  });

  it("is the bracket of the newest game, whichever order the games come in", () => {
    const games = [game("a", "2026-11-02", 3), game("b", "2026-12-01", 4.2), game("c", "2026-11-20", 2)];
    expect(lastBracket(games)).toBe(4.2);
    expect(lastBracket([...games].reverse())).toBe(4.2);
  });

  it("passes over the newest games when they saved no bracket", () => {
    expect(lastBracket([game("a", "2026-12-01", null), game("b", "2026-12-02", null), game("c", "2026-11-20", 2.7)])).toBe(2.7);
  });

  it("looks over every season", () => {
    expect(lastBracket([game("a", "2026-05-04", 3), game("c", "2025-11-20", 5)])).toBe(3);
  });

  it("breaks a tie on the day of play by the newest recorded, then by id", () => {
    const day = "2026-12-01";
    expect(lastBracket([game("a", day, 3, `${day}T20:00:00.000Z`), game("b", day, 4, `${day}T22:00:00.000Z`)])).toBe(4);
    expect(lastBracket([game("a", day, 3, `${day}T20:00:00.000Z`), game("b", day, 4, `${day}T20:00:00.000Z`)])).toBe(4);
    expect(lastBracket([game("b", day, 3, `${day}T20:00:00.000Z`), game("a", day, 4, `${day}T20:00:00.000Z`)])).toBe(3);
  });

  it("is null without a game that has a bracket, and cleans floating-point noise", () => {
    expect(lastBracket([])).toBeNull();
    expect(lastBracket([game("a", "2026-12-01", null)])).toBeNull();
    expect(lastBracket([game("a", "2026-12-01", 2.7000000000000006)])).toBe(2.7);
  });
});
