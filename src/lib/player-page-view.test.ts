import { describe, expect, it } from "vitest";

import {
  commandersWithShowcase,
  hasPlayerPageErrors,
  mapPlayerPageErrors,
  playerAccent,
  playerBanner,
  playerPageChanged,
  playerPageFromPlayer,
  playerPageRequest,
  validatePlayerPage,
} from "./player-page-view";
import { DEFAULT_POD_SKIN, EMPTY_BANNER, LIMITS, type CommanderCard, type PlayerSummary } from "@shared/api";

const ATRAXA: CommanderCard = {
  id: "atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: "Legendary Creature",
  imageUrl: null,
  scryfallUri: null,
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

const EDGAR: CommanderCard = {
  ...ATRAXA,
  id: "edgar",
  name: "Edgar Markov",
  colorIdentity: ["W", "B", "R"],
  setCode: "voc",
  setName: "Innistrad: Crimson Vow Commander",
};

const PRIYA: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander: ATRAXA,
  claimed: true,
  tagline: "Counters are a love language.",
  accent: "green",
  banner: { scene: "island", character: "wizard", commanders: [ATRAXA] },
};

const BLANK = { tagline: "", accent: null, scene: null, character: null, showcase: [] };

describe("the player page form", () => {
  it("fills the form from the player, with blanks for none", () => {
    expect(playerPageFromPlayer(PRIYA)).toEqual({
      tagline: "Counters are a love language.",
      accent: "green",
      scene: "island",
      character: "wizard",
      showcase: [ATRAXA],
    });
    expect(playerPageFromPlayer({ ...PRIYA, tagline: null, accent: null, banner: EMPTY_BANNER })).toEqual(BLANK);
  });

  it("stands in an empty banner for an answer that carries none", () => {
    expect(playerBanner({} as PlayerSummary)).toBe(EMPTY_BANNER);
  });

  it("keeps the line within the shared limit", () => {
    expect(validatePlayerPage(BLANK)).toEqual({});
    expect(validatePlayerPage({ ...BLANK, tagline: "a".repeat(LIMITS.playerTagline + 1) }).tagline).toBeDefined();
    expect(hasPlayerPageErrors({})).toBe(false);
    expect(hasPlayerPageErrors({ form: "No." })).toBe(true);
  });

  it("refuses more commanders than the banner holds, or one shown twice", () => {
    const four = [ATRAXA, KESS, EDGAR, { ...ATRAXA, id: "fourth" }];
    expect(validatePlayerPage({ ...BLANK, showcase: four }).showcaseCommanderCardIds).toBe(
      `Show at most ${LIMITS.showcaseCommanders} commanders.`,
    );
    expect(validatePlayerPage({ ...BLANK, showcase: [ATRAXA, KESS, ATRAXA] }).showcaseCommanderCardIds).toBe(
      "Show each commander once.",
    );
    expect(validatePlayerPage({ ...BLANK, showcase: [ATRAXA, KESS, EDGAR] })).toEqual({});
  });

  it("sends the line, the accent and the whole banner", () => {
    expect(playerPageRequest({ ...BLANK, tagline: "  A line  ", accent: "blue", scene: "swamp", character: "knight", showcase: [KESS, EDGAR] })).toEqual({
      tagline: "A line",
      accent: "blue",
      bannerScene: "swamp",
      bannerCharacter: "knight",
      showcaseCommanderCardIds: ["kess", "edgar"],
    });
    expect(playerPageRequest({ ...BLANK, tagline: "  " })).toEqual({
      tagline: null,
      accent: null,
      bannerScene: null,
      bannerCharacter: null,
      showcaseCommanderCardIds: [],
    });
  });

  it("knows which of the things changed, including the order of the commanders", () => {
    const current = playerPageFromPlayer(PRIYA);
    expect(playerPageChanged(current, PRIYA)).toBe(false);
    expect(playerPageChanged({ ...current, tagline: "Other" }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, accent: null }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, scene: "forest" }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, character: null }, PRIYA)).toBe(true);
    expect(playerPageChanged({ ...current, showcase: [ATRAXA, KESS] }, PRIYA)).toBe(true);
    expect(
      playerPageChanged({ ...current, showcase: [KESS, ATRAXA] }, { ...PRIYA, banner: { ...PRIYA.banner, commanders: [ATRAXA, KESS] } }),
    ).toBe(true);
  });

  it("puts the API's field messages in plain places", () => {
    expect(
      mapPlayerPageErrors({
        tagline: "Too long.",
        accent: "Choose an accent.",
        bannerScene: "No such scene.",
        bannerCharacter: "No such character.",
        showcaseCommanderCardIds: "No such card.",
        "showcaseCommanderCardIds[1]": "Shown twice.",
        form: "No.",
      }),
    ).toEqual({
      tagline: "Too long.",
      accent: "Choose an accent.",
      bannerScene: "No such scene.",
      bannerCharacter: "No such character.",
      showcaseCommanderCardIds: "No such card.",
      form: "No.",
    });
  });
});

describe("the accent and the showcase", () => {
  it("uses the player's accent, else the pod's", () => {
    expect(playerAccent(PRIYA, DEFAULT_POD_SKIN)).toBe("green");
    expect(playerAccent({ ...PRIYA, accent: null }, { accent: "blue", pattern: "grid" })).toBe("blue");
  });

  it("moves showcased commanders to the top, in the player's order", () => {
    const lines = [
      { commander: ATRAXA, games: 8, wins: 4 },
      { commander: KESS, games: 3, wins: 1 },
    ];
    expect(commandersWithShowcase(lines, [KESS, ATRAXA])).toEqual([
      { commander: KESS, games: 3, wins: 1, showcased: true },
      { commander: ATRAXA, games: 8, wins: 4, showcased: true },
    ]);
  });

  it("adds a showcased commander that has not been played, with no record", () => {
    expect(commandersWithShowcase([{ commander: ATRAXA, games: 2, wins: 1 }], [EDGAR])).toEqual([
      { commander: EDGAR, games: 0, wins: 0, showcased: true },
      { commander: ATRAXA, games: 2, wins: 1, showcased: false },
    ]);
  });

  it("leaves the list alone when nothing is showcased", () => {
    expect(commandersWithShowcase([{ commander: ATRAXA, games: 2, wins: 1 }], [])).toEqual([
      { commander: ATRAXA, games: 2, wins: 1, showcased: false },
    ]);
  });
});
