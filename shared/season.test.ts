import { describe, expect, it } from "vitest";

import { currentSeason, isIsoDate, seasonById, seasonEndsAt, seasonForDate, seasonsBetween } from "./season";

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
  it("puts each date in its four-month season", () => {
    expect(seasonForDate("2026-01-01")).toMatchObject({ id: "2026-01", startsOn: "2026-01-01", endsOn: "2026-04-30" });
    expect(seasonForDate("2026-05-01")).toMatchObject({ id: "2026-05", startsOn: "2026-05-01", endsOn: "2026-08-31" });
    expect(seasonForDate("2026-09-01")).toMatchObject({ id: "2026-09", startsOn: "2026-09-01", endsOn: "2026-12-31" });
  });

  it("keeps the last day of a season in that season", () => {
    expect(seasonForDate("2026-04-30").id).toBe("2026-01");
    expect(seasonForDate("2026-08-31").id).toBe("2026-05");
    expect(seasonForDate("2026-12-31").id).toBe("2026-09");
  });

  it("labels a season by its months and year", () => {
    expect(seasonForDate("2026-12-16").label).toBe("Sep–Dec 2026");
    expect(seasonForDate("2027-02-03").label).toBe("Jan–Apr 2027");
  });

  it("rejects a date that is not a calendar date", () => {
    expect(() => seasonForDate("yesterday")).toThrow(RangeError);
    expect(() => seasonForDate("2026-02-30")).toThrow(RangeError);
  });
});

describe("seasonById", () => {
  it("builds a season from its id", () => {
    expect(seasonById("2026-09")).toMatchObject({ id: "2026-09", startsOn: "2026-09-01", endsOn: "2026-12-31", label: "Sep–Dec 2026" });
  });

  it("rejects ids that are not the first month of a season", () => {
    expect(() => seasonById("2026-10")).toThrow(RangeError);
    expect(() => seasonById("2026")).toThrow(RangeError);
    expect(() => seasonById("")).toThrow(RangeError);
  });
});

describe("currentSeason", () => {
  it("follows the computer's clock", () => {
    expect(currentSeason(new Date(2026, 6, 1)).id).toBe("2026-05");
    expect(currentSeason(new Date(2027, 0, 1)).id).toBe("2027-01");
  });
});

describe("seasonsBetween", () => {
  it("lists the seasons two dates span, newest first", () => {
    expect(seasonsBetween("2026-01-15", "2026-12-16").map((season) => season.id)).toEqual([
      "2026-09",
      "2026-05",
      "2026-01",
    ]);
  });

  it("works in either order and across years", () => {
    expect(seasonsBetween("2026-12-16", "2025-10-02").map((season) => season.id)).toEqual([
      "2026-09",
      "2026-05",
      "2026-01",
      "2025-09",
    ]);
  });

  it("returns one season when both dates are in it", () => {
    expect(seasonsBetween("2026-09-03", "2026-10-21").map((season) => season.id)).toEqual(["2026-09"]);
  });
});

describe("seasonEndsAt", () => {
  it("ends at midnight after the last day", () => {
    const end = seasonEndsAt(seasonForDate("2026-12-16"));
    expect(end.getFullYear()).toBe(2027);
    expect(end.getMonth()).toBe(0);
    expect(end.getDate()).toBe(1);
    expect(end.getHours()).toBe(0);
  });
});
