import { describe, expect, it } from "vitest";

import {
  TROPHY_DETAILS_LIMIT,
  densityFor,
  densitySwitchLabel,
  earnedCount,
  otherDensity,
  readDensityPreference,
  resolveDensity,
  writeDensityPreference,
} from "./trophy-room";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("the trophy room's two densities", () => {
  it("shows the plaques while fewer than ten trophies are earned", () => {
    expect(TROPHY_DETAILS_LIMIT).toBe(10);
    expect(densityFor(0)).toBe("details");
    expect(densityFor(9)).toBe("details");
  });

  it("moves to icons alone from ten trophies", () => {
    expect(densityFor(10)).toBe("icons");
    expect(densityFor(35)).toBe("icons");
  });

  it("lets a remembered choice override the rule", () => {
    expect(resolveDensity(3, null)).toBe("details");
    expect(resolveDensity(35, null)).toBe("icons");
    expect(resolveDensity(3, "icons")).toBe("icons");
    expect(resolveDensity(35, "details")).toBe("details");
  });

  it("names what pressing the switch shows", () => {
    expect(densitySwitchLabel("details")).toBe("Icons only");
    expect(densitySwitchLabel("icons")).toBe("Show details");
    expect(otherDensity("details")).toBe("icons");
    expect(otherDensity("icons")).toBe("details");
  });

  it("remembers the choice in this browser", () => {
    const storage = memoryStorage();
    expect(readDensityPreference(storage)).toBeNull();
    writeDensityPreference(storage, "icons");
    expect(readDensityPreference(storage)).toBe("icons");
  });

  it("ignores a stored value that is not a density, and a browser without storage", () => {
    expect(readDensityPreference(memoryStorage({ "mtgpod:trophy-density": "huge" }))).toBeNull();
    expect(readDensityPreference(null)).toBeNull();
    expect(() => writeDensityPreference(null, "icons")).not.toThrow();
  });

  it("counts only the trophies that are earned", () => {
    expect(earnedCount([{ earned: true }, { earned: false }, { earned: true }])).toBe(2);
    expect(earnedCount([])).toBe(0);
  });
});
