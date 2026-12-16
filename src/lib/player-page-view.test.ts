import { describe, expect, it } from "vitest";

import {
  commandersWithPinned,
  hasPlayerPageErrors,
  mapPlayerPageErrors,
  playerAccent,
  playerPageChanged,
  playerPageFromPlayer,
  playerPageRequest,
  validatePlayerPage,
} from "./player-page-view";
import { DEFAULT_POD_SKIN, type CommanderCard, type PlayerSummary } from "@shared/api";

const ATRAXA: CommanderCard = {
  id: "atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: "Legendary Creature",
  imageUrl: null,
  artist: null,
  setCode: "c16",
  setName: "Commander 2016",
};

const KESS: CommanderCard = {
  ...ATRAXA,
  id: "kess",
  name: "Kess, Dissident Mage",
  colorIdentity: ["U", "B", "R"],
  setCode: "c17",
  setName: "Commander 2017",
};

const PRIYA: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander: ATRAXA,
  claimed: true,
  tagline: "Counters are a love language.",
  accent: "green",
  pinnedCommander: ATRAXA,
};

describe("the player page form", () => {
  it("fills the form from the player, with blanks for none", () => {
    expect(playerPageFromPlayer(PRIYA)).toEqual({
      tagline: "Counters are a love language.",
      accent: "green",
      pinnedCommander: ATRAXA,
    });
    expect(
      playerPageFromPlayer({ ...PRIYA, tagline: null, accent: null, pinnedCommander: null }),
    ).toEqual({ tagline: "", accent: null, pinnedCommander: null });
  });

  it("keeps the line within the shared limit", () => {
    expect(validatePlayerPage({ tagline: "", accent: null, pinnedCommander: null })).toEqual({});
    expect(
      validatePlayerPage({ tagline: "a".repeat(121), accent: null, pinnedCommander: null }).tagline,
    ).toBeDefined();
    expect(hasPlayerPageErrors({})).toBe(false);
    expect(hasPlayerPageErrors({ form: "No." })).toBe(true);
  });

  it("trims the request and sends nulls for removed pieces", () => {
    expect(
      playerPageRequest({ tagline: "  A line  ", accent: "blue", pinnedCommander: KESS }),
    ).toEqual({
      tagline: "A line",
      accent: "blue",
      pinnedCommanderCardId: "kess",
    });
    expect(playerPageRequest({ tagline: "  ", accent: null, pinnedCommander: null })).toEqual({
      tagline: null,
      accent: null,
      pinnedCommanderCardId: null,
    });
  });

  it("knows which of the three things changed", () => {
    const current = playerPageFromPlayer(PRIYA);
    expect(playerPageChanged(current, PRIYA)).toBe(false);
    expect(playerPageChanged({ ...current, tagline: "Other" }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, accent: null }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, pinnedCommander: KESS }, PRIYA)).toBe(true);
  });

  it("puts the API's field messages in plain places", () => {
    expect(
      mapPlayerPageErrors({
        tagline: "Too long.",
        accent: "Choose an accent.",
        "pinnedCommanderCardId": "No such card.",
        form: "No.",
      }),
    ).toEqual({
      tagline: "Too long.",
      accent: "Choose an accent.",
      pinnedCommanderCardId: "No such card.",
      form: "No.",
    });
  });
});

describe("the accent and pinned commander", () => {
  it("uses the player's accent, else the pod's", () => {
    expect(playerAccent(PRIYA, DEFAULT_POD_SKIN)).toBe("green");
    expect(playerAccent({ ...PRIYA, accent: null }, { accent: "blue", pattern: "grid" })).toBe("blue");
  });

  it("moves a pinned commander that has been played to the top", () => {
    const lines = [
      { commander: ATRAXA, games: 8, wins: 4 },
      { commander: KESS, games: 3, wins: 1 },
    ];
    expect(commandersWithPinned(lines, KESS)).toEqual([
      { commander: KESS, games: 3, wins: 1, pinned: true },
      { commander: ATRAXA, games: 8, wins: 4, pinned: false },
    ]);
  });

  it("adds a pinned commander that has not been played, with no record", () => {
    expect(commandersWithPinned([], KESS)).toEqual([{ commander: KESS, games: 0, wins: 0, pinned: true }]);
  });

  it("leaves the list alone when nothing is pinned", () => {
    expect(commandersWithPinned([{ commander: ATRAXA, games: 2, wins: 1 }], null)).toEqual([
      { commander: ATRAXA, games: 2, wins: 1, pinned: false },
    ]);
  });
});
