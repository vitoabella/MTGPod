import { describe, expect, it } from "vitest";

import {
  POD_TIER_LADDER,
  TIER_PROGRESS_CELLS,
  podTierByNumber,
  podTierFor,
  podTierLabel,
  podTierProgress,
  podTierRangeLabel,
  podTierTitle,
} from "./pod-tier";

describe("tier from points", () => {
  it("keeps the user's example: a pod at 180 points shares the 100–199 tier", () => {
    const tier = podTierFor(180);
    expect(tier.tier).toBe(2);
    expect(tier.min).toBe(100);
    expect(tier.max).toBe(199);
    expect(podTierRangeLabel(tier)).toBe("100–199");
  });

  it("widens each tier after the second to twice the one before", () => {
    expect([podTierFor(0).min, podTierFor(0).max]).toEqual([0, 99]);
    expect([podTierFor(200).min, podTierFor(200).max]).toEqual([200, 399]);
    expect([podTierFor(400).min, podTierFor(400).max]).toEqual([400, 799]);
    expect([podTierFor(800).min, podTierFor(800).max]).toEqual([800, 1599]);
    expect([podTierFor(1600).min, podTierFor(1600).max]).toEqual([1600, 3199]);
    expect([podTierFor(3200).min, podTierFor(3200).max]).toEqual([3200, 6399]);
    expect([podTierFor(6400).min, podTierFor(6400).max]).toEqual([6400, 12799]);
    expect([podTierFor(12800).min, podTierFor(12800).max]).toEqual([12800, 25599]);
    expect([podTierFor(25600).min, podTierFor(25600).max]).toEqual([25600, 51199]);
  });

  it("holds every score above the ladder in an open top tier", () => {
    const top = podTierFor(51200);
    expect(top.tier).toBe(POD_TIER_LADDER.length);
    expect(top.max).toBeNull();
    expect(podTierRangeLabel(top)).toBe("51,200 and up");
    expect(podTierFor(5_000_000)).toEqual(top);
    expect(podTierFor(51199).tier).toBe(POD_TIER_LADDER.length - 1);
  });

  it("reads a strange number as the first tier", () => {
    expect(podTierFor(-40).tier).toBe(1);
    expect(podTierFor(Number.NaN).tier).toBe(1);
    expect(podTierFor(Number.POSITIVE_INFINITY).tier).toBe(1);
    expect(podTierFor(99.9).tier).toBe(1);
  });
});

describe("tier titles", () => {
  it("gives every tier its own title, in ladder order", () => {
    const titles = POD_TIER_LADDER.map((_, index) => podTierTitle(index + 1));
    expect(titles[0]).toBe("Kitchen Table");
    expect(titles[1]).toBe("Pizza Night");
    expect(titles[titles.length - 1]).toBe("Hall of Fame");
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("reads a number off the ladder as the nearest rung", () => {
    expect(podTierByNumber(0).tier).toBe(1);
    expect(podTierByNumber(-5).title).toBe("Kitchen Table");
    expect(podTierByNumber(999).tier).toBe(POD_TIER_LADDER.length);
    expect(podTierByNumber(Number.NaN).tier).toBe(1);
  });

  it("names a tier with its number and title", () => {
    expect(podTierLabel(podTierFor(1000))).toBe("Tier 5 · Value Town");
  });
});

describe("progress through a tier", () => {
  it("fills the bar in whole tenths of the tier", () => {
    expect(podTierProgress(180)).toMatchObject({ tier: { tier: 2 }, into: 80, span: 100, toNext: 20, cells: 8 });
    expect(podTierProgress(100).cells).toBe(0);
    expect(podTierProgress(199).cells).toBe(9);
    expect(podTierProgress(200).cells).toBe(0);
  });

  it("measures a wide tier by its own width", () => {
    const progress = podTierProgress(2400);
    expect(progress.tier.tier).toBe(6);
    expect(progress.into).toBe(800);
    expect(progress.span).toBe(1600);
    expect(progress.toNext).toBe(800);
    expect(progress.cells).toBe(5);
    expect(progress.next?.tier).toBe(7);
  });

  it("has nothing left to reach at the top of the ladder", () => {
    const progress = podTierProgress(90000);
    expect(progress.next).toBeNull();
    expect(progress.toNext).toBeNull();
    expect(progress.span).toBeNull();
    expect(progress.cells).toBe(TIER_PROGRESS_CELLS);
  });
});
