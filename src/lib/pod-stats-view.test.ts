import { describe, expect, it } from "vitest";

import { mostPairedEmpty, pairFigure, topCommanderEmpty } from "./pod-stats-view";

describe("pairFigure", () => {
  it("writes the pair's games together out of the games of the period", () => {
    expect(pairFigure(13, 22)).toEqual({ figure: "13/22", spoken: "13 of 22", unit: "games together" });
    expect(pairFigure(21, 37)).toEqual({ figure: "21/37", spoken: "21 of 37", unit: "games together" });
  });

  it("uses the singular for a period with one game", () => {
    expect(pairFigure(1, 1)).toEqual({ figure: "1/1", spoken: "1 of 1", unit: "game together" });
  });
});

describe("the lines for a figure with nothing to show", () => {
  it("name the season, or every season for All time", () => {
    expect(mostPairedEmpty(false)).toBe("No shared games this season yet.");
    expect(mostPairedEmpty(true)).toBe("No shared games yet.");
    expect(topCommanderEmpty(false)).toBe("No wins with a recorded commander this season.");
    expect(topCommanderEmpty(true)).toBe("No wins with a recorded commander.");
  });
});
