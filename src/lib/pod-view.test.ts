import { describe, expect, it } from "vitest";

import {
  colorsForPlayer,
  formatGameDate,
  initialsFor,
  oneSidednessLabel,
  parsePodReference,
  podPath,
  seatCommander,
  sortGamesNewestFirst,
  todayIso,
} from "./pod-view";
import type { CommanderCard, GameRecord, PlayerSummary } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";

const commander: CommanderCard = {
  id: "card-1",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: "Legendary Creature — Phyrexian Angel Horror",
  imageUrl: "https://cards.scryfall.io/small/example.jpg",
  scryfallUri: null,
  artist: "Example Artist",
  setCode: "c16",
  setName: "Commander 2016",
};

const player: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander,
  claimed: true,
  tagline: null,
  accent: null,
  banner: EMPTY_BANNER,
};

function game(id: string, playedOn: string, createdAt: string): GameRecord {
  return {
    id,
    playedOn,
    createdAt,
    winnerId: "priya",
    table: [{ playerId: "priya", commander, turnOneSolRing: false }],
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 7,
    bracket: null,
    awards: [],
  };
}

describe("initialsFor", () => {
  it("takes the first three letters of one name", () => {
    expect(initialsFor("Alex")).toBe("ALE");
    expect(initialsFor("Theo")).toBe("THE");
  });

  it("takes word initials for longer names", () => {
    expect(initialsFor("Mary Jane")).toBe("MJ");
    expect(initialsFor("Mary Jane Watson")).toBe("MJW");
  });

  it("trims and handles an empty name", () => {
    expect(initialsFor("  sam  ")).toBe("SAM");
    expect(initialsFor("")).toBe("—");
  });
});

describe("parsePodReference", () => {
  it("reads a plain pod address", () => {
    expect(parsePodReference("k7m2q9xtp4bn")).toBe("k7m2q9xtp4bn");
  });

  it("reads a path or a whole link", () => {
    expect(parsePodReference("/p/k7m2q9xtp4bn")).toBe("k7m2q9xtp4bn");
    expect(parsePodReference("https://mtgpod.example/p/k7m2q9xtp4bn")).toBe("k7m2q9xtp4bn");
    expect(parsePodReference("mtgpod.example/p/k7m2q9xtp4bn/")).toBe("k7m2q9xtp4bn");
  });

  it("drops an owner fragment, query or surrounding spaces", () => {
    expect(parsePodReference("  https://mtgpod.example/p/k7m2q9xtp4bn#owner=secret  ")).toBe("k7m2q9xtp4bn");
    expect(parsePodReference("/p/k7m2q9xtp4bn?season=2026-09")).toBe("k7m2q9xtp4bn");
  });

  it("rejects text that is not a pod address", () => {
    expect(parsePodReference("")).toBeNull();
    expect(parsePodReference("hello there")).toBeNull();
    expect(parsePodReference("https://mtgpod.example/create")).toBeNull();
    expect(parsePodReference("https://mtgpod.example/p/ab")).toBeNull();
    expect(parsePodReference("/p/")).toBeNull();
  });
});

describe("sortGamesNewestFirst", () => {
  it("puts the newest day first and breaks ties by recording time", () => {
    const games = [
      game("old", "2026-12-01", "2026-12-01T20:00:00.000Z"),
      game("late", "2026-12-09", "2026-12-09T22:00:00.000Z"),
      game("early", "2026-12-09", "2026-12-09T20:00:00.000Z"),
    ];
    expect(sortGamesNewestFirst(games).map((entry) => entry.id)).toEqual(["late", "early", "old"]);
  });

  it("does not change the array it is given", () => {
    const games = [game("a", "2026-12-01", "2026-12-01T20:00:00.000Z")];
    const sorted = sortGamesNewestFirst(games);
    expect(sorted).not.toBe(games);
  });
});

describe("todayIso", () => {
  it("writes the local day, not the UTC one", () => {
    expect(todayIso(new Date(2026, 11, 16, 23, 30))).toBe("2026-12-16");
    expect(todayIso(new Date(2027, 0, 1, 0, 5))).toBe("2027-01-01");
    expect(todayIso(new Date(2026, 0, 9, 12))).toBe("2026-01-09");
  });
});

describe("game facts", () => {
  it("formats dates as month and day", () => {
    expect(formatGameDate("2026-12-14")).toBe("Dec 14");
    expect(formatGameDate("2026-05-07")).toBe("May 7");
  });

  it("names the one-sidedness score in plain words", () => {
    expect(oneSidednessLabel(1)).toBe("Close game");
    expect(oneSidednessLabel(3)).toBe("Clear win");
    expect(oneSidednessLabel(5)).toBe("Total blowout");
    expect(oneSidednessLabel(null)).toBeNull();
    expect(oneSidednessLabel(9)).toBeNull();
  });

  it("takes a player's colors from their usual commander", () => {
    expect(colorsForPlayer(player)).toEqual(["W", "U", "B", "G"]);
    expect(colorsForPlayer({ id: "x", name: "X", commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER })).toEqual([]);
  });

  it("finds the commander a player used in a game", () => {
    const record = game("g", "2026-12-01", "2026-12-01T20:00:00.000Z");
    expect(seatCommander(record, "priya")?.id).toBe("card-1");
    expect(seatCommander(record, "missing")).toBeNull();
  });

  it("builds pod paths", () => {
    expect(podPath("k7m2q9xtp4bn")).toBe("/p/k7m2q9xtp4bn");
    expect(podPath("pod one")).toBe("/p/pod%20one");
  });
});
