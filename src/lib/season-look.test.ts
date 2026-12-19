import { describe, expect, it } from "vitest";

import type { SeasonLook } from "@shared/api";
import { currentSeason, seasonById } from "@shared/season";

import { currentSeasonLook, nextSeasonNumber, seasonLookOf, seasonsAround, seasonTitle } from "./season-look";

const NOW = new Date(2026, 11, 19, 12, 0, 0);

const looks: readonly SeasonLook[] = [
  { id: "2026-05", number: 2, accent: "blue", scene: "island", updatedAt: "" },
  { id: "2026-09", number: 3, accent: "green", scene: "forest", updatedAt: "" },
];

describe("the seasons that are set up", () => {
  it("finds the season running now, and nothing while it is not set up", () => {
    expect(currentSeason(NOW).id).toBe("2026-09");
    expect(currentSeasonLook(looks, NOW)?.number).toBe(3);
    expect(currentSeasonLook([], NOW)).toBeNull();
    // A later season that is not set up has no look.
    expect(currentSeasonLook(looks, new Date(2027, 0, 10))).toBeNull();
    expect(seasonLookOf(looks, "2026-01")).toBeNull();
  });

  it("names a season with its number when it has one, and by the calendar alone otherwise", () => {
    expect(seasonTitle(seasonById("2026-09"), looks)).toBe("Season 3 · Sep–Dec 2026");
    expect(seasonTitle(seasonById("2026-01"), looks)).toBe("Jan–Apr 2026");
    expect(seasonTitle(seasonById("2026-01"), [])).toBe("Jan–Apr 2026");
  });

  it("suggests the number after the highest one in use", () => {
    expect(nextSeasonNumber(looks)).toBe(4);
    expect(nextSeasonNumber([])).toBe(1);
  });

  it("offers the seasons around the one running now, oldest first, across the turn of the year", () => {
    const around = seasonsAround(NOW).map((season) => season.id);

    // December 2026 lies in the season that started in September 2026.
    expect(around).toEqual(["2026-01", "2026-05", "2026-09", "2027-01", "2027-05"]);
    // A season that starts in September, stepped back into the year before.
    expect(seasonsAround(new Date(2026, 0, 15), 1, 1).map((season) => season.id)).toEqual(["2025-09", "2026-01", "2026-05"]);
  });
});
