import { describe, expect, it } from "vitest";

import {
  currentSeason,
  isIsoDate,
  seasonById,
  seasonEndsAt,
  seasonForDate,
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
  it("follows the GMT+00 calendar, whatever clock it runs on", () => {
    expect(currentSeason(new Date(Date.UTC(2026, 6, 1, 12))).id).toBe("2026-05");
    expect(currentSeason(new Date(Date.UTC(2027, 0, 1, 12))).id).toBe("2027-01");
  });

  it("turns a season over at midnight GMT+00", () => {
    expect(currentSeason(new Date("2026-12-31T23:59:59Z")).id).toBe("2026-09");
    expect(currentSeason(new Date("2027-01-01T00:00:00Z")).id).toBe("2027-01");
    expect(currentSeason(new Date("2026-04-30T23:59:59Z")).id).toBe("2026-01");
    expect(currentSeason(new Date("2026-05-01T00:00:00Z")).id).toBe("2026-05");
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

describe("seasonStartsAt and seasonEndsAt", () => {
  it("ends at midnight GMT+00 after the last day", () => {
    expect(seasonEndsAt(seasonForDate("2026-12-16")).toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(seasonEndsAt(seasonForDate("2026-02-03")).toISOString()).toBe("2026-05-01T00:00:00.000Z");
  });

  it("begins at midnight GMT+00 on the first day", () => {
    expect(seasonStartsAt(seasonForDate("2026-12-16")).toISOString()).toBe("2026-09-01T00:00:00.000Z");
  });

  it("ends exactly where the next season begins", () => {
    for (const date of ["2026-01-15", "2026-05-01", "2026-08-31", "2026-12-31"]) {
      const end = seasonEndsAt(seasonForDate(date));
      expect(seasonStartsAt(currentSeason(end)).getTime()).toBe(end.getTime());
    }
  });
});
