import { describe, expect, it } from "vitest";

import {
  SEASON_ZERO,
  currentSeason,
  earnsTrophies,
  isIsoDate,
  nextSeason,
  previousSeason,
  seasonById,
  seasonByNumber,
  seasonEndsAt,
  seasonForDate,
  seasonStartingIn,
  seasonStartsAt,
  seasonsBetween,
} from "./season";

describe("isIsoDate", () => {
  it("accepts a real calendar date", () => {
    expect(isIsoDate("2026-12-16")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
  });

  it("rejects dates that do not exist or are not written as YYYY-MM-DD", () => {
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("2026-12-32")).toBe(false);
    expect(isIsoDate("16-12-2026")).toBe(false);
    expect(isIsoDate("2026-12")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});

describe("seasonForDate", () => {
  it("puts every day of 2026 in Season 0", () => {
    for (const date of ["2026-01-01", "2026-04-30", "2026-05-01", "2026-08-31", "2026-09-01", "2026-12-31"]) {
      expect(seasonForDate(date)).toBe(SEASON_ZERO);
    }
    expect(SEASON_ZERO).toEqual({
      id: "2026-01",
      number: 0,
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      label: "2026",
    });
  });

  it("files a date from before 2026 in Season 0 as well, as nothing is older", () => {
    expect(seasonForDate("2025-10-02")).toBe(SEASON_ZERO);
    expect(seasonForDate("1993-08-05")).toBe(SEASON_ZERO);
  });

  it("puts each date from 2027 on in its four-month season", () => {
    expect(seasonForDate("2027-01-01")).toMatchObject({ id: "2027-01", number: 1, startsOn: "2027-01-01", endsOn: "2027-04-30" });
    expect(seasonForDate("2027-05-01")).toMatchObject({ id: "2027-05", number: 2, startsOn: "2027-05-01", endsOn: "2027-08-31" });
    expect(seasonForDate("2027-09-01")).toMatchObject({ id: "2027-09", number: 3, startsOn: "2027-09-01", endsOn: "2027-12-31" });
    expect(seasonForDate("2028-02-29")).toMatchObject({ id: "2028-01", number: 4, startsOn: "2028-01-01", endsOn: "2028-04-30" });
    expect(seasonForDate("2029-11-30")).toMatchObject({ id: "2029-09", number: 9 });
  });

  it("keeps the last day of a season in that season", () => {
    expect(seasonForDate("2027-04-30").id).toBe("2027-01");
    expect(seasonForDate("2027-08-31").id).toBe("2027-05");
    expect(seasonForDate("2027-12-31").id).toBe("2027-09");
  });

  it("labels a season by its months and year, and Season 0 by its year", () => {
    expect(seasonForDate("2026-12-16").label).toBe("2026");
    expect(seasonForDate("2027-02-03").label).toBe("Jan–Apr 2027");
    expect(seasonForDate("2027-12-16").label).toBe("Sep–Dec 2027");
  });

  it("rejects a date that is not a calendar date", () => {
    expect(() => seasonForDate("yesterday")).toThrow(RangeError);
    expect(() => seasonForDate("2026-02-30")).toThrow(RangeError);
  });
});

describe("seasonStartingIn", () => {
  it("gives the season that starts in a month of a year", () => {
    expect(seasonStartingIn(2027, 4)).toMatchObject({ id: "2027-05", number: 2, label: "May–Aug 2027" });
    expect(seasonStartingIn(2026, 0)).toBe(SEASON_ZERO);
  });

  it("rejects every other season before 2027, and the months no season starts in", () => {
    expect(() => seasonStartingIn(2026, 4)).toThrow(RangeError);
    expect(() => seasonStartingIn(2026, 8)).toThrow(RangeError);
    expect(() => seasonStartingIn(2025, 0)).toThrow(RangeError);
    expect(() => seasonStartingIn(2027, 1)).toThrow(RangeError);
  });
});

describe("seasonById", () => {
  it("builds a season from its id", () => {
    expect(seasonById("2027-09")).toMatchObject({ id: "2027-09", number: 3, startsOn: "2027-09-01", endsOn: "2027-12-31", label: "Sep–Dec 2027" });
    expect(seasonById("2026-01")).toBe(SEASON_ZERO);
  });

  it("rejects ids that are not the first month of a season", () => {
    expect(() => seasonById("2027-10")).toThrow(RangeError);
    expect(() => seasonById("2026-05")).toThrow(RangeError);
    expect(() => seasonById("2026-09")).toThrow(RangeError);
    expect(() => seasonById("2025-09")).toThrow(RangeError);
    expect(() => seasonById("2027")).toThrow(RangeError);
    expect(() => seasonById("")).toThrow(RangeError);
  });
});

describe("seasonByNumber, nextSeason and previousSeason", () => {
  it("numbers the seasons in turn from Season 0", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((number) => seasonByNumber(number).id)).toEqual([
      "2026-01",
      "2027-01",
      "2027-05",
      "2027-09",
      "2028-01",
      "2028-05",
      "2028-09",
      "2029-01",
    ]);
    for (const number of [0, 1, 2, 5, 12]) expect(seasonByNumber(number).number).toBe(number);
    expect(() => seasonByNumber(-1)).toThrow(RangeError);
    expect(() => seasonByNumber(1.5)).toThrow(RangeError);
  });

  it("walks the calendar forwards and backwards", () => {
    expect(nextSeason(SEASON_ZERO)).toEqual(seasonById("2027-01"));
    expect(nextSeason(seasonById("2027-09"))).toEqual(seasonById("2028-01"));
    expect(previousSeason(seasonById("2027-01"))).toBe(SEASON_ZERO);
    expect(previousSeason(SEASON_ZERO)).toBeNull();
  });
});

describe("currentSeason", () => {
  it("follows the GMT+00 calendar, whatever clock it runs on", () => {
    expect(currentSeason(new Date(Date.UTC(2026, 6, 1, 12))).id).toBe("2026-01");
    expect(currentSeason(new Date(Date.UTC(2027, 0, 1, 12))).id).toBe("2027-01");
    expect(currentSeason(new Date(Date.UTC(2027, 6, 1, 12))).id).toBe("2027-05");
  });

  it("turns a season over at midnight GMT+00", () => {
    expect(currentSeason(new Date("2026-12-31T23:59:59Z")).id).toBe("2026-01");
    expect(currentSeason(new Date("2027-01-01T00:00:00Z")).id).toBe("2027-01");
    expect(currentSeason(new Date("2027-04-30T23:59:59Z")).id).toBe("2027-01");
    expect(currentSeason(new Date("2027-05-01T00:00:00Z")).id).toBe("2027-05");
  });
});

describe("seasonsBetween", () => {
  it("lists the seasons two dates span, newest first", () => {
    expect(seasonsBetween("2027-01-15", "2027-12-16").map((season) => season.id)).toEqual([
      "2027-09",
      "2027-05",
      "2027-01",
    ]);
  });

  it("works in either order and across years, with Season 0 as the oldest", () => {
    expect(seasonsBetween("2028-12-16", "2026-10-02").map((season) => season.id)).toEqual([
      "2028-09",
      "2028-05",
      "2028-01",
      "2027-09",
      "2027-05",
      "2027-01",
      "2026-01",
    ]);
  });

  it("returns one season when both dates are in it", () => {
    expect(seasonsBetween("2027-09-03", "2027-10-21").map((season) => season.id)).toEqual(["2027-09"]);
    expect(seasonsBetween("2026-02-03", "2026-11-21").map((season) => season.id)).toEqual(["2026-01"]);
  });
});

describe("seasonStartsAt and seasonEndsAt", () => {
  it("ends at midnight GMT+00 after the last day", () => {
    expect(seasonEndsAt(seasonForDate("2027-12-16")).toISOString()).toBe("2028-01-01T00:00:00.000Z");
    expect(seasonEndsAt(seasonForDate("2027-02-03")).toISOString()).toBe("2027-05-01T00:00:00.000Z");
    expect(seasonEndsAt(SEASON_ZERO).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("begins at midnight GMT+00 on the first day", () => {
    expect(seasonStartsAt(seasonForDate("2027-12-16")).toISOString()).toBe("2027-09-01T00:00:00.000Z");
    expect(seasonStartsAt(SEASON_ZERO).toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("ends exactly where the next season begins", () => {
    for (const date of ["2026-01-15", "2027-01-15", "2027-05-01", "2027-08-31", "2027-12-31"]) {
      const end = seasonEndsAt(seasonForDate(date));
      expect(seasonStartsAt(currentSeason(end)).getTime()).toBe(end.getTime());
    }
  });
});

describe("earnsTrophies", () => {
  it("is false for every day of Season 0 and true from Season 1 on", () => {
    expect(earnsTrophies("2026-01-01")).toBe(false);
    expect(earnsTrophies("2026-12-31")).toBe(false);
    expect(earnsTrophies("2025-10-02")).toBe(false);
    expect(earnsTrophies("2027-01-01")).toBe(true);
    expect(earnsTrophies("2029-11-30")).toBe(true);
  });

  it("is false for a day that is not a calendar date", () => {
    expect(earnsTrophies("yesterday")).toBe(false);
    expect(earnsTrophies("2027-02-30")).toBe(false);
    expect(earnsTrophies("")).toBe(false);
  });
});
