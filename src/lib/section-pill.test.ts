import { describe, expect, it } from "vitest";

import {
  OUTLINE_GAP,
  OUTLINE_LANE,
  PLAYER_PAGE_SECTIONS,
  POD_PAGE_SECTIONS,
  POD_SETTINGS_SECTIONS,
  SECTION_LINE,
  SECTION_OFFSET,
  outlineClears,
  outlineTop,
  pageScrolls,
  sectionOnScreen,
  sectionScrollTop,
  type PageSection,
} from "./section-pill";

describe("where the outline hangs", () => {
  it("stands a step below the top bar's lower edge", () => {
    expect(outlineTop(66)).toBe(66 + OUTLINE_GAP);
    expect(outlineTop(151.6)).toBe(152 + OUTLINE_GAP);
  });

  it("takes the corner itself on a page with no top bar", () => {
    expect(outlineTop(null)).toBe(OUTLINE_GAP);
  });

  it("keeps a real step of air", () => {
    expect(OUTLINE_GAP).toBeGreaterThanOrEqual(8);
    expect(OUTLINE_GAP).toBeLessThanOrEqual(24);
  });
});

describe("when the outline may be drawn", () => {
  // An outline hanging at 82px, in a lane that starts 48px before a 1440px window's right edge.
  const top = 82;
  const laneLeft = 1440 - OUTLINE_LANE;

  it("is drawn when the cover ends before its lane", () => {
    expect(outlineClears(354, 1296, top, laneLeft)).toBe(true);
  });

  it("waits while a cover that reaches its lane still stands in the corner", () => {
    expect(outlineClears(354, 1440, top, laneLeft)).toBe(false);
    expect(outlineClears(120, 1440, top, laneLeft)).toBe(false);
  });

  it("is drawn once the cover's lower edge has passed its top edge", () => {
    expect(outlineClears(top, 1440, top, laneLeft)).toBe(true);
    expect(outlineClears(40, 1440, top, laneLeft)).toBe(true);
  });

  it("keeps a lane as wide as the outline", () => {
    expect(OUTLINE_LANE).toBeGreaterThanOrEqual(28);
  });
});

describe("the section the page is showing", () => {
  it("holds the filled marker until the next section's top passes the line", () => {
    const tops = [400, 900, 1600, 2400];

    expect(sectionOnScreen(tops, 0)).toBe(0);
    // The first heading reaches the line at 400 - 120.
    expect(sectionOnScreen(tops, 279)).toBe(0);
    expect(sectionOnScreen(tops, 280)).toBe(0);
    expect(sectionOnScreen(tops, 500)).toBe(0);
    expect(sectionOnScreen(tops, 780)).toBe(1);
    expect(sectionOnScreen(tops, 1480)).toBe(2);
    expect(sectionOnScreen(tops, 2280)).toBe(3);
    expect(sectionOnScreen(tops, 5000)).toBe(3);
  });

  it("still fills the first marker before any section has reached the line", () => {
    expect(sectionOnScreen([900, 1800], 0)).toBe(0);
  });

  it("takes its own line, so the same scroll can show another section", () => {
    const tops = [400, 900];

    expect(sectionOnScreen(tops, 499, 400)).toBe(0);
    expect(sectionOnScreen(tops, 500, 400)).toBe(1);
  });

  it("names no section on a page with none", () => {
    expect(sectionOnScreen([], 0)).toBe(-1);
  });

  it("uses a line near the top of the window", () => {
    expect(SECTION_LINE).toBeGreaterThan(0);
    expect(SECTION_LINE).toBeLessThanOrEqual(160);
  });
});

describe("whether the page is long enough to scroll", () => {
  it("is not when the page fits the window", () => {
    expect(pageScrolls(800, 800)).toBe(false);
    expect(pageScrolls(801, 800)).toBe(false);
  });

  it("is when the page runs past the window", () => {
    expect(pageScrolls(802, 800)).toBe(true);
    expect(pageScrolls(4000, 800)).toBe(true);
  });
});

describe("where a marker leaves its section", () => {
  it("puts the heading a short step under the top edge", () => {
    expect(sectionScrollTop(1800)).toBe(1800 - SECTION_OFFSET);
  });

  it("never scrolls above the top of the page", () => {
    expect(sectionScrollTop(4)).toBe(0);
    expect(sectionScrollTop(-20)).toBe(0);
  });

  it("asks for a whole pixel of scroll", () => {
    expect(sectionScrollTop(1000.4, 12)).toBe(988);
  });
});

describe("the sections each page lists", () => {
  function check(sections: readonly PageSection[], labels: readonly string[]) {
    expect(sections.map((section) => section.label)).toEqual(labels);
    expect(new Set(sections.map((section) => section.id)).size).toBe(sections.length);
    expect(sections.every((section) => section.id.length > 0 && section.label.length > 0)).toBe(true);
  }

  it("names the pod page's four boards as their headings do", () => {
    check(POD_PAGE_SECTIONS, ["Pod record", "Leaderboard", "Game history", "Trophy room"]);
  });

  it("names the player page's sections as their headings do", () => {
    check(PLAYER_PAGE_SECTIONS, ["Seasons", "Most shared table", "Commanders", "Trophy case"]);
  });

  it("names the settings sections as their headings do", () => {
    check(POD_SETTINGS_SECTIONS, [
      "Pod details",
      "The look",
      "Players",
      "Claimed names",
      "Keep this pod safe",
      "Members",
      "Owner link",
      "This browser",
    ]);
  });
});
