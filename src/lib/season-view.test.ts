import { describe, expect, it } from "vitest";

import {
  countdownSegments,
  countdownText,
  defaultSeasonId,
  gameCountLabel,
  isAllTime,
  nextSeason,
  seasonByIdOrNull,
  seasonCountdown,
  seasonIdForDate,
  seasonLabel,
  seasonNumber,
  seasonOptions,
} from "./season-view";
import { ALL_SEASONS } from "@shared/api";
import { seasonForDate } from "@shared/season";

const SEASON = seasonForDate("2026-09-15");

describe("seasonOptions", () => {
  it("labels each option by the season's dates, keeping the given order", () => {
    const options = seasonOptions(["2026-09", "2026-05"]);
    expect(options.map((option) => option.label)).toEqual(["Sep–Dec 2026", "May–Aug 2026"]);
    expect(options[0]?.season?.endsOn).toBe("2026-12-31");
  });

  it("adds All time as the last choice when asked, and never as a season", () => {
    const options = seasonOptions(["2026-09", ALL_SEASONS, "2026-05"], { allTime: true });
    expect(options.map((option) => [option.id, option.label, option.season])).toEqual([
      ["2026-09", "Sep–Dec 2026", SEASON],
      ["2026-05", "May–Aug 2026", expect.anything()],
      ["all", "All time", null],
    ]);
    expect(seasonOptions(["2026-09", ALL_SEASONS]).map((option) => option.id)).toEqual(["2026-09"]);
    expect(isAllTime("all")).toBe(true);
    expect(isAllTime("2026-09")).toBe(false);
    expect(isAllTime(null)).toBe(false);
  });

  it("drops unknown ids and repeats", () => {
    expect(seasonOptions(["2026-09", "bad", "2026-09"]).map((option) => option.id)).toEqual(["2026-09"]);
  });

  it("returns an empty list when nothing is valid", () => {
    expect(seasonOptions([])).toEqual([]);
  });
});

describe("defaultSeasonId", () => {
  const now = new Date(Date.UTC(2026, 11, 16, 12));

  it("prefers the current season", () => {
    expect(defaultSeasonId(["2026-05", "2026-09"], now)).toBe("2026-09");
  });

  it("falls back to the first listed season", () => {
    expect(defaultSeasonId(["2026-01", "2025-09"], now)).toBe("2026-01");
  });

  it("returns the current season when the list is empty", () => {
    expect(defaultSeasonId([], now)).toBe("2026-09");
  });
});

describe("seasonCountdown", () => {
  it("counts down to the last second before midnight GMT+00", () => {
    const countdown = seasonCountdown(SEASON, new Date("2026-12-31T23:59:30Z"));
    expect(countdown).toEqual({ ended: false, days: 0, hours: 0, minutes: 0, seconds: 30 });
  });

  it("is over at midnight GMT+00 after the last day", () => {
    const countdown = seasonCountdown(SEASON, new Date("2027-01-01T00:00:01Z"));
    expect(countdown.ended).toBe(true);
    expect(countdown.days + countdown.hours + countdown.minutes + countdown.seconds).toBe(0);
  });

  it("splits the time left into whole days, hours, minutes and seconds", () => {
    // The season is 122 whole days on the GMT+00 calendar, so every part is exact.
    const now = new Date("2026-09-01T04:05:06Z");
    expect(seasonCountdown(SEASON, now)).toEqual({
      ended: false,
      days: 121,
      hours: 19,
      minutes: 54,
      seconds: 54,
    });
  });

  it("keeps the same time left on a clock set anywhere", () => {
    // The last second of the year in Greenwich is already the new year in
    // Tokyo, but the season ends at the same moment for both.
    const last = new Date("2026-12-31T23:59:59Z");
    expect(seasonCountdown(SEASON, last)).toEqual({ ended: false, days: 0, hours: 0, minutes: 0, seconds: 1 });
    expect(seasonCountdown(SEASON, new Date(last.getTime() + 1000)).ended).toBe(true);
  });
});

describe("countdown text", () => {
  const countdown = { ended: false, days: 1, hours: 21, minutes: 56, seconds: 4 };

  it("pads each part and includes seconds by default", () => {
    expect(countdownText(countdown)).toBe("01d 21h 56m 04s");
    expect(countdownText({ ended: false, days: 122, hours: 0, minutes: 0, seconds: 0 })).toBe("122d 00h 00m 00s");
  });

  it("leaves out seconds for reduced motion", () => {
    expect(countdownText(countdown, { seconds: false })).toBe("01d 21h 56m");
  });

  it("says the season is over once it ends", () => {
    expect(countdownText({ ...countdown, ended: true })).toBe("Season over");
  });

  it("makes three segments without seconds and four with them", () => {
    expect(countdownSegments(countdown, { seconds: false })).toHaveLength(3);
    expect(countdownSegments(countdown)).toHaveLength(4);
    expect(countdownSegments(countdown)[3]).toEqual({ value: "04", unit: "sec" });
  });
});

describe("nextSeason", () => {
  it("rolls into the calendar's next season", () => {
    expect(nextSeason(SEASON)).toMatchObject({ id: "2027-01", label: "Jan–Apr 2027" });
    expect(nextSeason(seasonForDate("2026-05-02"))).toMatchObject({ id: "2026-09", label: "Sep–Dec 2026" });
  });
});

describe("season helpers", () => {
  it("labels ids and dates, and refuses dates that are not real", () => {
    expect(seasonLabel("2026-05")).toBe("May–Aug 2026");
    expect(seasonLabel("nonsense")).toBe("nonsense");
    expect(seasonIdForDate("2026-12-31")).toBe("2026-09");
    expect(seasonIdForDate("2026-02-30")).toBeNull();
    expect(seasonByIdOrNull("2026-10")).toBeNull();
  });

  it("pluralises the game count", () => {
    expect(gameCountLabel(1)).toBe("1 game");
    expect(gameCountLabel(0)).toBe("0 games");
    expect(gameCountLabel(12)).toBe("12 games");
  });
});

describe("seasonNumber", () => {
  // A pod's seasons, newest first, with the current season always among them.
  const pod = ["2026-09", "2026-05", "2025-09"];

  it("numbers a season by how many of the pod's seasons are older", () => {
    expect(seasonNumber(pod, "2025-09")).toBe(1);
    expect(seasonNumber(pod, "2026-05")).toBe(2);
    expect(seasonNumber(pod, "2026-09")).toBe(3);
  });

  it("treats a season the pod has no games in yet as its next one", () => {
    expect(seasonNumber(["2026-09"], "2026-09")).toBe(1);
    expect(seasonNumber(["2026-05"], "2026-09")).toBe(2);
  });

  it("puts a game dated before every recorded season in season 1", () => {
    expect(seasonNumber(pod, "2025-01")).toBe(1);
  });

  it("ignores repeats and unknown ids, and refuses a season that is not one", () => {
    expect(seasonNumber(["2026-09", "2026-09", "nonsense", "2025-05", "2025-05"], "2026-09")).toBe(2);
    expect(seasonNumber(pod, "2026-13")).toBeNull();
    expect(seasonNumber(pod, "")).toBeNull();
  });
});
