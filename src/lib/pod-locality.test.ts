import { describe, expect, it } from "vitest";

import {
  LOCALITY_CHOICES,
  UNIVERSAL_TIME_LABEL,
  browserTimeZone,
  localityNote,
  localityOffsetLabel,
} from "./pod-locality";
import { DEFAULT_POD_TIME_ZONE, hasTimeZoneChoice } from "@shared/time-zone";

const WINTER = new Date("2026-12-19T12:00:00Z");
const SUMMER = new Date("2026-07-19T12:00:00Z");

describe("the locality list", () => {
  it("names GMT+00 and offers the clocks by country", () => {
    expect(UNIVERSAL_TIME_LABEL).toBe("Universal time (UTC)");
    expect(LOCALITY_CHOICES.length).toBeGreaterThan(250);
    expect(LOCALITY_CHOICES.map((choice) => choice.label)).toContain("Netherlands");
    expect(LOCALITY_CHOICES.map((choice) => choice.label)).toContain("United States (New York)");
  });

  it("reads the browser's clock, when the list offers it", () => {
    const zone = browserTimeZone();
    expect(zone === null || hasTimeZoneChoice(zone)).toBe(true);
  });
});

describe("the locality note", () => {
  it("follows daylight saving", () => {
    expect(localityOffsetLabel("Europe/Amsterdam", WINTER)).toBe("GMT+01");
    expect(localityOffsetLabel("Europe/Amsterdam", SUMMER)).toBe("GMT+02");
    expect(localityOffsetLabel(DEFAULT_POD_TIME_ZONE, SUMMER)).toBe("GMT+00");
  });

  it("says what a country's clock keeps, and that seasons keep GMT+00", () => {
    expect(localityNote("Europe/Amsterdam", WINTER)).toBe(
      "Netherlands · GMT+01 now. Trophies that go by the time of day are judged on this clock; seasons still turn over at midnight GMT+00.",
    );
    expect(localityNote("America/Detroit", WINTER)).toBe(
      "United States (New York) · GMT-05 now. Trophies that go by the time of day are judged on this clock; seasons still turn over at midnight GMT+00.",
    );
    expect(localityNote(DEFAULT_POD_TIME_ZONE, WINTER)).toBe(
      "Universal time (UTC) · GMT+00 now. Trophies that go by the time of day are judged on GMT+00. Seasons turn over at midnight GMT+00 for every pod, whatever its locality.",
    );
  });
});
