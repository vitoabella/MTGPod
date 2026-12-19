import { describe, expect, it } from "vitest";

import {
  clockOf,
  DEFAULT_POD_TIME_ZONE,
  hasTimeZoneChoice,
  localClock,
  timeZoneChoices,
  timeZoneFrom,
  timeZoneLabel,
  timeZoneOffsetLabel,
  timeZoneOffsetMinutes,
  timeZonePlace,
} from "./time-zone";

const at = (iso: string) => new Date(iso);

describe("timeZoneFrom", () => {
  it("accepts the name of a clock as it is spelled", () => {
    expect(timeZoneFrom("Europe/Amsterdam")).toBe("Europe/Amsterdam");
    expect(timeZoneFrom("America/New_York")).toBe("America/New_York");
  });

  it("accepts GMT+00 in any case, trimmed", () => {
    expect(timeZoneFrom(DEFAULT_POD_TIME_ZONE)).toBe("UTC");
    expect(timeZoneFrom(" utc ")).toBe("UTC");
  });

  it("spells a name its own way, whatever case or spaces it arrived in", () => {
    expect(timeZoneFrom("europe/amsterdam")).toBe("Europe/Amsterdam");
    expect(timeZoneFrom(" AMERICA/NEW_YORK ")).toBe("America/New_York");
  });

  it("brings an older name and a merged zone back as the clock that stands for them", () => {
    // One engine spells Calcutta and another Kolkata; they are one clock.
    expect(timeZoneFrom("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(timeZoneFrom("Europe/Kiev")).toBe("Europe/Kyiv");
    // Detroit keeps the time of New York from 2026 on, so it is that clock.
    expect(timeZoneFrom("America/Detroit")).toBe("America/New_York");
    expect(timeZoneFrom("Australia/Melbourne")).toBe("Australia/Sydney");
  });

  it("takes a place the tables do not know as it was sent, when it is a time zone", () => {
    // Neither engine lists the old US/Eastern, and both accept it.
    expect(timeZoneFrom("US/Eastern")).toBe("US/Eastern");
    expect(timeZoneFrom("Etc/GMT+5")).toBe("Etc/GMT+5");
  });

  it("refuses an offset, a made-up name and anything that is not text", () => {
    for (const value of [
      "",
      "   ",
      "Mars/Olympus",
      // A bare offset names no place, and engines would otherwise take it.
      "+02:00",
      "-05:00",
      "GMT+2",
      "GMT",
      5,
      null,
      undefined,
      {},
      "x".repeat(65),
    ]) {
      expect(timeZoneFrom(value)).toBeNull();
    }
  });
});

describe("clockOf", () => {
  it("leaves a choice of the list alone and maps every other name onto one", () => {
    expect(clockOf("America/New_York")).toBe("America/New_York");
    expect(clockOf("America/Indiana/Winamac")).toBe("America/New_York");
    expect(clockOf("Asia/Rangoon")).toBe("Asia/Yangon");
    expect(clockOf("Europe/Brussels")).toBe("Europe/Brussels");
  });
});

describe("timeZoneChoices", () => {
  const choices = timeZoneChoices();

  it("offers most countries one clock, and more where their clocks differ", () => {
    expect(choices.length).toBeGreaterThan(250);
    expect(choices.length).toBeLessThan(350);

    // Argentina's seventeen zones agree from 2026 on, so it is one choice.
    expect(choices.filter((choice) => choice.id.startsWith("America/Argentina/")).map((choice) => choice.id)).toEqual([
      "America/Argentina/Buenos_Aires",
    ]);
    expect(choices.find((choice) => choice.id === "America/Argentina/Buenos_Aires")?.label).toBe("Argentina");

    // The United States keeps eight clocks from 2026 on.
    const unitedStates = choices.filter((choice) => choice.label.startsWith("United States"));
    expect(unitedStates.map((choice) => choice.id)).toEqual([
      "America/Adak",
      "America/Anchorage",
      "America/Chicago",
      "America/Denver",
      "Pacific/Honolulu",
      "America/Los_Angeles",
      "America/New_York",
      "America/Phoenix",
    ]);
  });

  it("names a country with one clock by the country alone", () => {
    expect(choices.find((choice) => choice.id === "Europe/Amsterdam")?.label).toBe("Netherlands");
    expect(choices.find((choice) => choice.id === "Asia/Tokyo")?.label).toBe("Japan");
  });

  it("names each of a country's clocks by its place", () => {
    // Crimea keeps Moscow's time and the rest of Ukraine does not.
    expect(choices.find((choice) => choice.id === "Europe/Kyiv")?.label).toBe("Ukraine (Kyiv)");
    expect(choices.find((choice) => choice.id === "Europe/Simferopol")?.label).toBe("Ukraine (Simferopol)");
    expect(choices.filter((choice) => choice.label === "Ukraine")).toEqual([]);
  });

  it("is in the order of the settings page, by country", () => {
    const labels = choices.map((choice) => choice.label);
    const placeOf = (label: string) => labels.indexOf(labels.find((entry) => entry.startsWith(label)) ?? "");
    expect(placeOf("Argentina")).toBeLessThan(placeOf("Belgium"));
    expect(placeOf("Belgium")).toBeLessThan(placeOf("France"));
    expect(placeOf("France")).toBeLessThan(placeOf("Germany"));
    expect(placeOf("Germany")).toBeLessThan(placeOf("Netherlands"));
    // A country's clocks stay together.
    const first = labels.findIndex((label) => label.startsWith("United States"));
    let last = first;
    while (labels[last + 1]?.startsWith("United States")) last += 1;
    expect(labels.slice(first, last + 1).every((label) => label.startsWith("United States"))).toBe(true);
    expect(last - first).toBe(7);
  });

  it("leaves out GMT+00 and the offsets that name no place", () => {
    const ids = choices.map((choice) => choice.id);
    expect(ids).not.toContain(DEFAULT_POD_TIME_ZONE);
    expect(ids.some((id) => id.startsWith("Etc/"))).toBe(false);
    expect(hasTimeZoneChoice(DEFAULT_POD_TIME_ZONE)).toBe(true);
    expect(hasTimeZoneChoice("Europe/Amsterdam")).toBe(true);
    expect(hasTimeZoneChoice("Europe/Brussels")).toBe(true);
    expect(hasTimeZoneChoice("America/Detroit")).toBe(false);
    expect(hasTimeZoneChoice("Etc/GMT+5")).toBe(false);
  });

  it("gives every choice a label of its own", () => {
    const labels = choices.map((choice) => choice.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);
  });
});

describe("timeZoneLabel", () => {
  it("names a clock by its country, and by its place too when the country has several", () => {
    expect(timeZoneLabel("Europe/Amsterdam")).toBe("Netherlands");
    expect(timeZoneLabel("Pacific/Chatham")).toBe("New Zealand (Chatham)");
    expect(timeZoneLabel("America/Denver")).toBe("United States (Denver)");
  });

  it("names a zone that is not a choice by the clock it keeps", () => {
    expect(timeZoneLabel("America/Detroit")).toBe("United States (New York)");
    expect(timeZoneLabel("Asia/Calcutta")).toBe("India");
  });

  it("names GMT+00 in full, and an unknown zone by its place", () => {
    expect(timeZoneLabel(DEFAULT_POD_TIME_ZONE)).toBe("Universal time (UTC)");
    expect(timeZoneLabel("Etc/GMT+5")).toBe("GMT+5");
    expect(timeZonePlace("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(timeZonePlace("Australia/Lord_Howe")).toBe("Lord Howe");
  });
});

describe("localClock", () => {
  it("reads the wall clock of the locality", () => {
    // Half past nine on GMT+00 is half past ten in Amsterdam in December,
    // and half past eleven in July.
    expect(localClock(at("2026-12-19T21:30:00Z"), "Europe/Amsterdam")).toEqual({
      year: 2026,
      month: 12,
      day: 19,
      hour: 22,
      minute: 30,
      second: 0,
      weekday: 6,
    });
    expect(localClock(at("2026-07-19T21:30:00Z"), "Europe/Amsterdam")).toMatchObject({
      month: 7,
      day: 19,
      hour: 23,
    });
  });

  it("finds the day a moment falls on in the locality", () => {
    // Half past three in the afternoon on New Year's Eve in Greenwich is
    // already New Year's Day in Tokyo, and still the morning in New York.
    const instant = at("2026-12-31T15:30:00Z");
    expect(localClock(instant, "Asia/Tokyo")).toMatchObject({
      year: 2027,
      month: 1,
      day: 1,
      hour: 0,
      minute: 30,
      weekday: 5,
    });
    expect(localClock(instant, "America/New_York")).toMatchObject({
      year: 2026,
      month: 12,
      day: 31,
      hour: 10,
      minute: 30,
      weekday: 4,
    });
  });

  it("reads midnight as the start of the day, not the end of the one before", () => {
    expect(localClock(at("2026-12-31T23:59:59Z"), "UTC")).toEqual({
      year: 2026,
      month: 12,
      day: 31,
      hour: 23,
      minute: 59,
      second: 59,
      weekday: 4,
    });
    expect(localClock(at("2027-01-01T00:00:00Z"), "UTC")).toMatchObject({
      year: 2027,
      month: 1,
      day: 1,
      hour: 0,
      minute: 0,
      second: 0,
      weekday: 5,
    });
  });
});

describe("timeZoneOffsetMinutes", () => {
  it("counts minutes east of GMT+00 and follows daylight saving", () => {
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "UTC")).toBe(0);
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "Europe/Amsterdam")).toBe(60);
    expect(timeZoneOffsetMinutes(at("2026-07-19T12:00:00Z"), "Europe/Amsterdam")).toBe(120);
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "America/New_York")).toBe(-300);
    expect(timeZoneOffsetMinutes(at("2026-07-19T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "Asia/Tokyo")).toBe(540);
  });

  it("keeps the minutes of the zones that are not whole hours", () => {
    // Newfoundland is three and a half hours behind in December.
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "America/St_Johns")).toBe(-210);
    // The Chatham Islands are thirteen hours and three quarters ahead in December.
    expect(timeZoneOffsetMinutes(at("2026-12-19T12:00:00Z"), "Pacific/Chatham")).toBe(825);
    // Tehran has kept three and a half hours ahead all year since 2022.
    expect(timeZoneOffsetMinutes(at("2026-07-19T12:00:00Z"), "Asia/Tehran")).toBe(210);
  });
});

describe("timeZoneOffsetLabel", () => {
  it("writes whole hours shortly and keeps the minutes of the others", () => {
    expect(timeZoneOffsetLabel(0)).toBe("GMT+00");
    expect(timeZoneOffsetLabel(60)).toBe("GMT+01");
    expect(timeZoneOffsetLabel(-300)).toBe("GMT-05");
    expect(timeZoneOffsetLabel(330)).toBe("GMT+05:30");
    expect(timeZoneOffsetLabel(-210)).toBe("GMT-03:30");
  });
});
