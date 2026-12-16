import { describe, expect, it } from "vitest";

import { BRACKETS, bracketLabel, bracketName, bracketShortLabel } from "./brackets";

describe("bracket names", () => {
  it("uses the names Wizards of the Coast gave the five brackets", () => {
    expect(BRACKETS).toEqual([1, 2, 3, 4, 5]);
    expect(bracketName(1)).toBe("Exhibition");
    expect(bracketName(2)).toBe("Battlecruiser");
    expect(bracketName(3)).toBe("Clash");
    expect(bracketName(4)).toBe("High-Power");
    expect(bracketName(5)).toBe("Unlimited");
  });

  it("writes the number beside its name", () => {
    expect(bracketLabel(3)).toBe("Bracket 3 · Clash");
    expect(bracketShortLabel(4)).toBe("4 · High-Power");
  });

  it("says plainly when no bracket was recorded", () => {
    expect(bracketLabel(null)).toBe("No bracket recorded");
    expect(bracketShortLabel(null)).toBe("Not recorded");
  });

  it("falls back to the number for a number outside the five", () => {
    expect(bracketLabel(7)).toBe("Bracket 7");
    expect(bracketName(0)).toBeNull();
  });
});
