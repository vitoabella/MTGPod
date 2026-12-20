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

const commander: CommanderCard = {
  id: "card-1",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: "Legendary Creature — Phyrexian Angel Horror",
  imageUrl: "https://cards.scryfall.io/small/example.jpg",
  artUrl: null,
  scryfallUri: null,
  artist: "Example Artist",
  setCode: "c16",
  setName: "Commander 2016",
};

const player: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander,
  decks: [],
  claimed: true,
  tagline: null,
  accent: null,
  card: null,
  progress: null,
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
  it("reads a pod's name on its own, typed with spaces or underscores, in any casing", () => {
    expect(parsePodReference("Vitos_Pod#Best")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("  Vitos Pod # Best  ")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("vitos_pod#BEST")).toEqual({ name: "vitos_pod#BEST", ownerToken: null, inviteToken: null });
  });

  it("reads an address, a link to any of the pod's pages, and a link without its scheme", () => {
    expect(parsePodReference("/Vitos_Pod%23Best")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("/Vitos_Pod%23Best/")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("https://mtgpod.example/Vitos_Pod%23Best")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("https://mtgpod.example/Vitos_Pod%23Best/players/abc/claim")).toEqual({
      name: "Vitos_Pod#Best",
      ownerToken: null,
      inviteToken: null,
    });
    expect(parsePodReference("mtgpod.example/Vitos_Pod%23Best/")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    expect(parsePodReference("/vitos_pod%23best")).toEqual({ name: "vitos_pod#best", ownerToken: null, inviteToken: null });
  });

  it("hands back the key of an owner link, and drops a query or surrounding spaces", () => {
    expect(parsePodReference("  https://mtgpod.example/Vitos_Pod%23Best#owner=secret  ")).toEqual({
      name: "Vitos_Pod#Best",
      ownerToken: "secret",
      inviteToken: null,
    });
    expect(parsePodReference("Vitos_Pod#Best#owner=secret")).toEqual({
      name: "Vitos_Pod#Best",
      ownerToken: "secret",
      inviteToken: null,
    });
    expect(parsePodReference("/Vitos_Pod%23Best?season=2026-09")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
    // An owner fragment that is not a key is ignored, and the pod still opens.
    expect(parsePodReference("/Vitos_Pod%23Best#owner=")).toEqual({ name: "Vitos_Pod#Best", ownerToken: null, inviteToken: null });
  });

  it("hands back the key of an invite link apart from an owner key", () => {
    expect(parsePodReference("https://mtgpod.example/Vitos_Pod%23Best#invite=invited-1")).toEqual({
      name: "Vitos_Pod#Best",
      ownerToken: null,
      inviteToken: "invited-1",
    });
    expect(parsePodReference("/Vitos_Pod%23Best#invite=")).toEqual({
      name: "Vitos_Pod#Best",
      ownerToken: null,
      inviteToken: null,
    });
  });

  it("rejects text that is not a pod's name or address", () => {
    expect(parsePodReference("")).toBeNull();
    expect(parsePodReference("hello there")).toBeNull();
    expect(parsePodReference("Thursday Night Pod")).toBeNull();
    expect(parsePodReference("Vito's_Pod#Best")).toBeNull();
    expect(parsePodReference("https://mtgpod.example/create")).toBeNull();
    expect(parsePodReference("/")).toBeNull();
    expect(parsePodReference("/Vitos_Pod#Best")).toBeNull();
    expect(parsePodReference("/Vitos_Pod%23Be%zz")).toBeNull();
    expect(parsePodReference("/p/Vitos_Pod%23Best")).toBeNull();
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
    expect(colorsForPlayer({ id: "x", name: "X", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null })).toEqual([]);
  });

  it("finds the commander a player used in a game", () => {
    const record = game("g", "2026-12-01", "2026-12-01T20:00:00.000Z");
    expect(seatCommander(record, "priya")?.id).toBe("card-1");
    expect(seatCommander(record, "missing")).toBeNull();
  });

  it("builds pod paths, with the name's # encoded so it never starts a fragment", () => {
    expect(podPath("Vitos_Pod#Best")).toBe("/Vitos_Pod%23Best");
    expect(podPath("pod one")).toBe("/pod%20one");
  });
});
