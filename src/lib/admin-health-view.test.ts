import { describe, expect, it } from "vitest";

import { formatDuration, formatUptime } from "./admin-health-view";

describe("the server's running time in words", () => {
  it("names the two largest units that matter", () => {
    expect(formatUptime(3 * 86_400 + 4 * 3_600 + 7 * 60 + 9)).toBe("3 days 4 hours");
    expect(formatUptime(2 * 3_600 + 5 * 60)).toBe("2 hours 5 minutes");
    expect(formatUptime(4 * 60 + 30)).toBe("4 minutes");
    expect(formatUptime(9)).toBe("9 seconds");
  });

  it("keeps a single unit singular", () => {
    expect(formatUptime(86_400 + 3_600)).toBe("1 day 1 hour");
    expect(formatUptime(60)).toBe("1 minute");
    expect(formatUptime(1)).toBe("1 second");
  });

  it("never speaks of a negative time", () => {
    expect(formatUptime(-5)).toBe("0 seconds");
  });
});

describe("how long a request took, in words", () => {
  it("uses milliseconds under a second and seconds under a minute", () => {
    expect(formatDuration(12.4)).toBe("12 ms");
    expect(formatDuration(1404)).toBe("1.4 s");
  });

  it("names whole minutes past a minute", () => {
    expect(formatDuration(125_000)).toBe("2 min 5 s");
  });
});
