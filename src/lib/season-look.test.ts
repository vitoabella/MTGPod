import { describe, expect, it } from "vitest";

import type { SeasonLook } from "@shared/api";
import { currentSeason, seasonById } from "@shared/season";

import { currentSeasonLook, seasonLookOf, seasonNumberTitle, seasonsAround, seasonTitle, seasonTitleForId } from "./season-look";

const NOW = new Date(2027, 8, 19, 12, 0, 0);

const looks: readonly SeasonLook[] = [
  { id: "2027-05", number: 2, accent: "blue", scene: "island", updatedAt: "" },
  { id: "2027-09", number: 3, accent: "green", scene: "forest", updatedAt: "" },
];

describe("the seasons that are set up", () => {
  it("finds the season running now, and nothing while it is not set up", () => {
    expect(currentSeason(NOW).id).toBe("2027-09");
    expect(currentSeasonLook(looks, NOW)?.number).toBe(3);
    expect(currentSeasonLook([], NOW)).toBeNull();
    // A later season that is not set up has no look.
    expect(currentSeasonLook(looks, new Date(2028, 0, 10))).toBeNull();
    expect(seasonLookOf(looks, "2026-01")).toBeNull();
  });

  it("names every season by its number and its dates, set up or not", () => {
    expect(seasonTitle(seasonById("2027-09"))).toBe("Season 3 · Sep–Dec 2027");
    expect(seasonTitle(seasonById("2026-01"))).toBe("Season 0 · 2026");
    expect(seasonTitleForId("2027-01")).toBe("Season 1 · Jan–Apr 2027");
    expect(seasonTitleForId("nonsense")).toBe("nonsense");
  });

  it("names a season by its number alone", () => {
    expect(seasonNumberTitle("2026-01")).toBe("Season 0");
    expect(seasonNumberTitle("2028-01")).toBe("Season 4");
    expect(seasonNumberTitle("2026-09")).toBeNull();
  });

  it("offers the seasons around the one running now, oldest first", () => {
    expect(seasonsAround(NOW).map((season) => season.id)).toEqual(["2027-01", "2027-05", "2027-09", "2028-01", "2028-05"]);
    // The seasons before the one running now reach back to Season 0 and stop there.
    expect(seasonsAround(new Date(2027, 1, 15), 2, 1).map((season) => season.id)).toEqual(["2026-01", "2027-01", "2027-05"]);
    // Season 0 is the first there is, so nothing comes before it.
    expect(seasonsAround(new Date(2026, 0, 15), 2, 1).map((season) => season.id)).toEqual(["2026-01", "2027-01"]);
  });
});
