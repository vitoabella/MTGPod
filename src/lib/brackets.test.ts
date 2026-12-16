import { describe, expect, it } from "vitest";

import {
  BRACKETS,
  bracketDescription,
  bracketLabel,
  bracketName,
  bracketPosition,
  bracketPositionName,
  bracketShortLabel,
} from "./brackets";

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
    expect(bracketLabel(0.5)).toBe("Bracket 0.5");
    expect(bracketName(0)).toBeNull();
  });
});

describe("a bracket between two whole ones", () => {
  it("sits on a whole bracket, in its lower or upper tenths, or halfway between two", () => {
    expect(bracketPosition(3)).toEqual({ kind: "exact", bracket: 3 });
    expect(bracketPosition(3.1)).toEqual({ kind: "low", bracket: 3 });
    expect(bracketPosition(3.4)).toEqual({ kind: "low", bracket: 3 });
    expect(bracketPosition(3.5)).toEqual({ kind: "between", lower: 3, upper: 4 });
    expect(bracketPosition(3.6)).toEqual({ kind: "high", bracket: 3 });
    expect(bracketPosition(2.9)).toEqual({ kind: "high", bracket: 2 });
    expect(bracketPosition(5)).toEqual({ kind: "exact", bracket: 5 });
  });

  it("names the position in the words players use", () => {
    expect(bracketPositionName(2)).toBe("Battlecruiser");
    expect(bracketPositionName(2.3)).toBe("Low Battlecruiser");
    expect(bracketPositionName(2.8)).toBe("High Battlecruiser");
    expect(bracketPositionName(2.5)).toBe("Between Battlecruiser and Clash");
    expect(bracketPositionName(4.5)).toBe("Between High-Power and Unlimited");
    // The bracket already named High does not say it twice.
    expect(bracketPositionName(4.2)).toBe("Low High-Power");
    expect(bracketPositionName(4.7)).toBe("Upper High-Power");
  });

  it("describes the nearest bracket, and what changes at the halfway point", () => {
    expect(bracketDescription(3)).toMatch(/disruption/);
    expect(bracketDescription(3.4)).toBe(bracketDescription(3));
    expect(bracketDescription(2.7)).toBe(bracketDescription(2));
    expect(bracketDescription(3.5)).toMatch(/fast mana/);
    expect(bracketDescription(1)).not.toBe(bracketDescription(5));
  });

  it("writes the tenths beside the position", () => {
    expect(bracketLabel(2.7)).toBe("Bracket 2.7 · High Battlecruiser");
    expect(bracketLabel(3.5)).toBe("Bracket 3.5 · Between Clash and High-Power");
    expect(bracketLabel(4)).toBe("Bracket 4 · High-Power");
    expect(bracketShortLabel(2.7)).toBe("2.7 · High Battlecruiser");
  });
});
