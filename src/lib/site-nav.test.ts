import { describe, expect, it } from "vitest";

import { PODS_BOARD_NAME } from "./leaderboard-view";
import {
  BOARD_PATH,
  MINI_GAMES_PATH,
  NOT_OPEN_YET,
  REPORT_SUGGEST_PATH,
  SITE_LINKS,
  siteLinkIsCurrent,
  siteLinksFor,
} from "./site-nav";

describe("the top bar's links", () => {
  it("lead with the board of pods, under the name the board is given", () => {
    expect(PODS_BOARD_NAME).toBe("The Best Pods");
    expect(SITE_LINKS[0]).toEqual({ to: BOARD_PATH, label: "The Best Pods", accountOnly: false });
  });

  it("name Mini-games and Report / Suggest for an account only", () => {
    expect(siteLinksFor(false).map((link) => link.label)).toEqual(["The Best Pods"]);
    expect(siteLinksFor(true).map((link) => link.label)).toEqual(["The Best Pods", "Mini-games", "Report / Suggest"]);
    expect(SITE_LINKS.filter((link) => link.accountOnly).map((link) => link.to)).toEqual([
      MINI_GAMES_PATH,
      REPORT_SUGGEST_PATH,
    ]);
  });

  it("give every link an address of its own, apart from a pod's name", () => {
    const addresses = SITE_LINKS.map((link) => link.to);
    expect(new Set(addresses).size).toBe(addresses.length);
    // A pod lives at its name, which always carries a #; none of these could be mistaken for one.
    expect(addresses.every((to) => !to.includes("#"))).toBe(true);
  });

  it("give every link that stands for an unbuilt screen a screen of its own, named as the link is", () => {
    const unbuilt = SITE_LINKS.filter((link) => link.accountOnly);
    expect(unbuilt.map((link) => link.to).sort()).toEqual(Object.keys(NOT_OPEN_YET).sort());
    for (const link of unbuilt) {
      expect(NOT_OPEN_YET[link.to]?.title).toBe(link.label);
      expect(NOT_OPEN_YET[link.to]?.note).not.toMatch(/not open yet/i);
    }
    // The board is built, so no such screen stands behind its link.
    expect(NOT_OPEN_YET[BOARD_PATH]).toBeUndefined();
  });

  it("mark the link of the page on screen, and the board at an account's home", () => {
    const board = SITE_LINKS[0]!;
    const miniGames = SITE_LINKS[1]!;
    const reportSuggest = SITE_LINKS[2]!;

    expect(siteLinkIsCurrent(board, "/leaderboard", false)).toBe(true);
    expect(siteLinkIsCurrent(board, "/leaderboard", true)).toBe(true);
    // A visitor's home is the front door, not the board.
    expect(siteLinkIsCurrent(board, "/", false)).toBe(false);
    expect(siteLinkIsCurrent(board, "/", true)).toBe(true);
    expect(siteLinkIsCurrent(board, "/Thursday_Night%23Pod", true)).toBe(false);

    expect(siteLinkIsCurrent(miniGames, "/mini-games", true)).toBe(true);
    expect(siteLinkIsCurrent(miniGames, "/mini-games", false)).toBe(true);
    expect(siteLinkIsCurrent(reportSuggest, "/feedback", true)).toBe(true);
    expect(siteLinkIsCurrent(reportSuggest, "/mini-games", true)).toBe(false);
  });
});
