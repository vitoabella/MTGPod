import { describe, expect, it } from "vitest";

import { manaCostLabel, readManaCost } from "./mana";

describe("reading a mana cost", () => {
  it("turns the five colors and colorless into symbols", () => {
    expect(readManaCost("{W}{U}{B}{R}{G}{C}")).toEqual([
      { kind: "symbol", color: "W", text: "W" },
      { kind: "symbol", color: "U", text: "U" },
      { kind: "symbol", color: "B", text: "B" },
      { kind: "symbol", color: "R", text: "R" },
      { kind: "symbol", color: "G", text: "G" },
      { kind: "symbol", color: "C", text: "C" },
    ]);
  });

  it("keeps a number as plain text in the same style", () => {
    expect(readManaCost("{2}{W}{B}")).toEqual([
      { kind: "text", text: "2" },
      { kind: "symbol", color: "W", text: "W" },
      { kind: "symbol", color: "B", text: "B" },
    ]);
  });

  it("leaves hybrids, X and unusual pieces as plain text", () => {
    expect(readManaCost("{X}{G/W}{W/P}{S}{10}")).toEqual([
      { kind: "text", text: "X" },
      { kind: "text", text: "G/W" },
      { kind: "text", text: "W/P" },
      { kind: "text", text: "S" },
      { kind: "text", text: "10" },
    ]);
  });

  it("treats missing and malformed costs as nothing to draw", () => {
    expect(readManaCost(null)).toEqual([]);
    expect(readManaCost("")).toEqual([]);
    expect(readManaCost("  ")).toEqual([]);
  });

  it("keeps words outside the braces and reads the cost aloud", () => {
    expect(readManaCost("Tap: {G}")).toEqual([
      { kind: "text", text: "Tap:" },
      { kind: "symbol", color: "G", text: "G" },
    ]);
    expect(manaCostLabel("{2}{W}")).toBe("2 generic W mana");
  });
});
