import { describe, expect, it } from "vitest";

import { firstVisitBaseline, isGameUnseen, moveSeenThrough, readSeenThrough, seenThroughMoment, writeSeenThrough } from "./seen";
import type { StorageLike } from "./owner-key";
import type { GameRecord } from "@shared/api";

function game(id: string, createdAt: string): GameRecord {
  return {
    id,
    playedOn: createdAt.slice(0, 10),
    createdAt,
    winnerId: "alex",
    table: [{ playerId: "alex", commander: null, turnOneSolRing: false }],
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 6,
    bracket: null,
    awards: [],
  };
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return storage;
}

describe("isGameUnseen", () => {
  const seen = "2026-12-10T20:00:00.000Z";

  it("marks a game recorded after the last look", () => {
    expect(isGameUnseen(game("g", "2026-12-11T20:00:00.000Z"), seen)).toBe(true);
  });

  it("does not mark games recorded at or before the last look", () => {
    expect(isGameUnseen(game("g", "2026-12-10T20:00:00.000Z"), seen)).toBe(false);
    expect(isGameUnseen(game("g", "2026-12-01T20:00:00.000Z"), seen)).toBe(false);
  });

  it("marks nothing before the browser has a baseline", () => {
    expect(isGameUnseen(game("g", "2026-12-11T20:00:00.000Z"), null)).toBe(false);
  });

  it("ignores unreadable times", () => {
    expect(isGameUnseen(game("g", "not a time"), seen)).toBe(false);
    expect(isGameUnseen(game("g", "2026-12-11T20:00:00.000Z"), "not a time")).toBe(false);
  });
});

describe("seenThroughMoment", () => {
  it("uses now when every recording is older", () => {
    const now = new Date("2026-12-16T12:00:00.000Z");
    const moment = seenThroughMoment([game("g", "2026-12-15T20:00:00.000Z")], now);
    expect(moment.toISOString()).toBe(now.toISOString());
  });

  it("takes the newest recording when the clock lags behind the server", () => {
    const now = new Date("2026-12-16T12:00:00.000Z");
    const moment = seenThroughMoment([game("g", "2026-12-16T12:05:00.000Z")], now);
    expect(moment.toISOString()).toBe("2026-12-16T12:05:00.000Z");
  });
});

describe("firstVisitBaseline", () => {
  it("treats the current list as seen on a first visit", () => {
    const now = new Date("2026-12-16T12:00:00.000Z");
    const baseline = firstVisitBaseline([game("g", "2026-12-14T20:00:00.000Z")], now);
    expect(baseline.toISOString()).toBe(now.toISOString());
  });
});

describe("stored seen marks", () => {
  it("round-trips the timestamp per pod", () => {
    const storage = memoryStorage();
    const moment = new Date("2026-12-16T12:00:00.000Z");
    expect(writeSeenThrough("pod-one", moment, storage)).toBe(moment.toISOString());
    expect(readSeenThrough("pod-one", storage)).toBe(moment.toISOString());
    expect(readSeenThrough("pod-two", storage)).toBeNull();
  });

  it("ignores a stored value that is not a time", () => {
    const storage = memoryStorage({ "mtgpod.seen.pod": "yesterday" });
    expect(readSeenThrough("pod", storage)).toBeNull();
  });

  it("reads null without storage", () => {
    expect(readSeenThrough("pod", null)).toBeNull();
  });

  it("keeps one mark for a pod whatever casing its address was opened in", () => {
    const storage = memoryStorage();
    writeSeenThrough("Thursday_Night#Pod", new Date("2026-12-16T12:00:00.000Z"), storage);
    expect(readSeenThrough("thursday_night#pod", storage)).toBe("2026-12-16T12:00:00.000Z");
  });

  it("carries the mark to a pod's new name, and leaves a pod without one alone", () => {
    const storage = memoryStorage();
    writeSeenThrough("Old_Pod#Name", new Date("2026-12-16T12:00:00.000Z"), storage);

    moveSeenThrough("Old_Pod#Name", "New_Pod#Name", storage);
    expect(readSeenThrough("New_Pod#Name", storage)).toBe("2026-12-16T12:00:00.000Z");
    expect(readSeenThrough("Old_Pod#Name", storage)).toBeNull();

    moveSeenThrough("Quiet_Pod#Name", "Loud_Pod#Name", storage);
    expect(readSeenThrough("Loud_Pod#Name", storage)).toBeNull();
  });
});
