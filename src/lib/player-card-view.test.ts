import { describe, expect, it } from "vitest";

import {
  DEFAULT_PLAYER_CARD,
  LIMITS,
  type MeResponse,
  type PlayerCard,
  type PlayerSummary,
  type SeasonLook,
} from "@shared/api";

import {
  cardParts,
  claimedPlayerCard,
  firstSeasonOf,
  manaCostLabel,
  orderedColors,
  playerCardLabel,
  profilePlayerCard,
  statsLabel,
  trophyLine,
  unclaimedFlavor,
  unclaimedPlayerCard,
} from "@/lib/player-card-view";
import { characterOf, randomCharacter, sameCard } from "@/lib/player-card-parts";
import { computeAccountPerformance } from "@shared/stats";
import { DEFAULT_EXPANSION_SYMBOL, expansionSymbolFor, FIRST_SEASON } from "@/lib/pixel/set-symbols";
import { GOLD_FRAME, COLORLESS_FRAME } from "@/lib/pixel/frame";
import { cardHeight, cardScaleFor, cardScaleForHeight, cardWidth } from "@/components/player-card";

function player(overrides: Partial<PlayerSummary> = {}): PlayerSummary {
  return {
    id: "p1",
    name: "Vito",
    commander: null,
 decks: [],
    claimed: true,
    tagline: null,
    accent: null,
    card: {
      body: "slim",
      hair: "spiky",
      skin: "green",
      art: "mountain",
      colors: ["R", "G", "R"],
      flavor: "If one goblin is a problem, twenty are a solution.",
    },
    progress: {
      accountId: "Vito#the_Powerful",
      points: 250,
      level: 3,
      title: "Precon Pilot",
      toNextLevel: 50,
      displayName: "Vito",
      games: 17,
      wins: 4,
      trophies: 12,
    },
    ...overrides,
  };
}

describe("the card of a claimed name", () => {
  it("is titled with the account's ID read as a title, costs its level and colors, and carries its lifetime facts", () => {
    const view = claimedPlayerCard(player(), "gold");
    expect(view).not.toBeNull();
    expect(view?.claimed).toBe(true);
    expect(view?.title).toBe("Vito, the Powerful");
    // The ID is shown with the hashtag name's spaces, never the underscores it is kept with.
    expect(view?.accountId).toBe("Vito#the Powerful");
    // The colors come once each and in the order of a cost.
    expect(view?.cost).toEqual({ generic: 3, colors: ["R", "G"] });
    expect(view?.subtype).toBe("Precon Pilot");
    expect(view?.flavor).toBe("If one goblin is a problem, twenty are a solution.");
    expect([view?.power, view?.toughness]).toEqual([4, 17]);
    expect(view?.trophies).toBe(12);
    expect(view?.art).toBe("mountain");
    expect(view?.avatar).toEqual({ body: "slim", hair: "spiky", skin: "green" });
    // Two colors make a gold frame.
    expect(view?.frame).toBe(GOLD_FRAME);
    expect(view?.symbol).toEqual({
      kind: "expansion",
      symbol: expansionSymbolFor("Vito#the_Powerful"),
    });
  });

  it("falls back to the roster name, and to the default card, when the account has neither", () => {
    const bare = player({
      name: "VitoStorm",
      card: null,
      progress: { accountId: null, points: 0, level: 1, title: "Precon Pilot", toNextLevel: 100, displayName: "", games: 0, wins: 0, trophies: 0 },
    });
    const view = claimedPlayerCard(bare, "blue");
    expect(view?.title).toBe("VitoStorm");
    expect(view?.accountId).toBeNull();
    expect(view?.avatar).toEqual(cardParts(DEFAULT_PLAYER_CARD));
    expect(view?.cost).toEqual({ generic: 1, colors: [] });
    // A colorless card takes the gray frame, and its symbol is still rolled for the name.
    expect(view?.frame).toBe(COLORLESS_FRAME);
    expect(view?.symbol).toEqual({ kind: "expansion", symbol: expansionSymbolFor("VitoStorm") });
  });

  it("is not dealt for a name nobody has claimed", () => {
    expect(claimedPlayerCard(player({ claimed: false, card: null, progress: null }), "gold")).toBeNull();
  });

  it("is read out in one sentence", () => {
    const view = claimedPlayerCard(player(), "gold")!;
    expect(playerCardLabel(view)).toBe(
      "Player card for Vito, the Powerful (Vito#the Powerful): mana cost 3, red mana, green mana, Creature — Precon Pilot, 4 wins in 17 games, 12 trophies, flavor text: If one goblin is a problem, twenty are a solution.",
    );
    expect(manaCostLabel({ generic: 2, colors: ["W"] })).toBe("2, white mana");
    expect(manaCostLabel({ generic: 1, colors: [] })).toBe("1");
    expect(trophyLine(0)).toBe("No trophies yet");
    expect(trophyLine(1)).toBe("1 trophy");
    expect(trophyLine(1200)).toBe("1,200 trophies");
    expect(statsLabel(1, 1)).toBe("1 win in 1 game");
    expect(statsLabel(null, null)).toBe("record not read yet");
  });
});

describe("the card of a name still to be claimed", () => {
  it("is drawn from what the pod knows: its level here, its record here and its trophies here", () => {
    const name = { name: "Vito" };
    const view = unclaimedPlayerCard(name, { games: 9, wins: 3, rate: 1 / 3 }, 2, 150, "red");
    expect(view.claimed).toBe(false);
    expect(view.title).toBe("Vito, the Unclaimed");
    expect(view.cost).toEqual({ generic: 2, colors: [] });
    expect(view.subtype).toBe("Unknown");
    expect([view.power, view.toughness]).toEqual([3, 9]);
    expect(view.trophies).toBe(2);
    // The shadow stands in the Blind Eternities, under the core set of the first season.
    expect(view.art).toBe("void");
    expect(view.avatar).toBeNull();
    expect(view.symbol).toEqual({ kind: "core", season: FIRST_SEASON });
    expect(view.frame).toBe(COLORLESS_FRAME);
  });

  it("belongs to the season its first game was played in, when that season has a number", () => {
    const seasons: SeasonLook[] = [
      { id: "2027-05", number: 2, accent: "blue", scene: "island", updatedAt: "" },
      { id: "2027-09", number: 3, accent: "green", scene: "forest", updatedAt: "" },
    ];

    expect(firstSeasonOf({ firstPlayedOn: "2027-07-04" }, seasons)).toBe(2);
    expect(firstSeasonOf({ firstPlayedOn: "2027-10-19" }, seasons)).toBe(3);
    // Before the first game, or in a season with no number, the card belongs to the first season.
    expect(firstSeasonOf({ firstPlayedOn: null }, seasons)).toBe(FIRST_SEASON);
    expect(firstSeasonOf({ firstPlayedOn: "2027-02-01" }, seasons)).toBe(FIRST_SEASON);
    expect(firstSeasonOf({ firstPlayedOn: "not a date" }, seasons)).toBe(FIRST_SEASON);
    expect(unclaimedPlayerCard({ name: "Vito" }, null, 0, 0, "gold", 3).symbol).toEqual({ kind: "core", season: 3 });
  });

  it("has no stats until the pod's record has been read", () => {
    const view = unclaimedPlayerCard({ name: "Vito" }, null, 0, 0, "gold");
    expect([view.power, view.toughness]).toEqual([null, null]);
    expect(view.cost.generic).toBe(1);
  });

  it("carries a joke about the game, rolled once from the name", () => {
    expect(unclaimedFlavor("Vito")).toBe(unclaimedFlavor("Vito"));
    expect(unclaimedFlavor("Vito").length).toBeLessThanOrEqual(LIMITS.cardFlavor);
    const lines = new Set(["Alex", "Sam", "Priya", "Maya", "Theo", "Jordan"].map(unclaimedFlavor));
    expect(lines.size).toBeGreaterThan(1);
  });
});

describe("the account's own card on My profile", () => {
  const profile: MeResponse = {
    user: { id: "u1", email: "vito@example.com", name: "Vito" },
    identity: { displayName: "Vito", hashtag: "the_Powerful", accountId: "Vito#the_Powerful" },
    experience: 1250,
    card: { ...DEFAULT_PLAYER_CARD, colors: ["U"] },
    trophies: 7,
    totals: { games: 40, wins: 11, rate: 0.275 },
    performance: computeAccountPerformance(new Set(), []),
    decks: [],
    pods: [],
    siteAdmin: false,
  };

  it("is built from the profile's facts and the card on show", () => {
    const view = profilePlayerCard(profile);
    expect(view.title).toBe("Vito, the Powerful");
    expect(view.accountId).toBe("Vito#the Powerful");
    expect(view.cost).toEqual({ generic: 13, colors: ["U"] });
    expect(view.subtype).toBe("Netdecker");
    expect([view.power, view.toughness, view.trophies]).toEqual([11, 40, 7]);
    expect(view.symbol).toEqual({
      kind: "expansion",
      symbol: expansionSymbolFor("Vito#the_Powerful"),
    });
  });

  it("can show a card that is still being edited, without changing the saved one", () => {
    const draft: PlayerCard = { ...DEFAULT_PLAYER_CARD, art: "city", colors: ["W", "B"], flavor: "Draft" };
    const view = profilePlayerCard(profile, draft, "red");
    expect(view.art).toBe("city");
    expect(view.flavor).toBe("Draft");
    expect(view.accent).toBe("red");
    expect(view.cost.colors).toEqual(["W", "B"]);
    expect(profile.card.art).toBe(DEFAULT_PLAYER_CARD.art);
  });
});

describe("the parts of a card", () => {
  it("order the colors of a cost once each", () => {
    expect(orderedColors(["G", "R", "G", "W"])).toEqual(["W", "R", "G"]);
    expect(orderedColors([])).toEqual([]);
  });

  it("tell two cards apart by what they print", () => {
    const card: PlayerCard = { ...DEFAULT_PLAYER_CARD, flavor: "  " };
    // Blank flavor text prints nothing, like none at all.
    expect(sameCard(card, { ...card, flavor: null })).toBe(true);
    expect(sameCard(card, { ...card, flavor: "Draft" })).toBe(false);
    expect(sameCard({ ...card, colors: ["R", "G"] }, { ...card, colors: ["G", "R"] })).toBe(true);
    expect(sameCard(card, { ...card, hair: "bald" })).toBe(false);
  });

  it("roll a body, a hair and a skin that each differ from the ones they replace", () => {
    const current = characterOf(DEFAULT_PLAYER_CARD);
    for (let roll = 0; roll < 20; roll += 1) {
      const next = randomCharacter(current);
      expect(next.body).not.toBe(current.body);
      expect(next.hair).not.toBe(current.hair);
      expect(next.skin).not.toBe(current.skin);
    }
  });

  it("give every symbol a fallback", () => {
    expect(DEFAULT_EXPANSION_SYMBOL.id).toBe("star");
  });

  it("size a card to the box it is shown in, at a whole pixel a cell", () => {
    // The popover on a phone is 352 wide inside its padding; My profile's column is 328.
    expect(cardScaleFor(328)).toBe(7);
    expect(cardScaleFor(312)).toBe(6);
    expect(cardScaleFor(200)).toBe(5);
    for (const scale of [5, 6, 7, 8]) {
      expect(cardWidth(scale)).toBe(44 * scale + 16);
      expect(cardHeight(scale)).toBe(32 * scale + 224);
    }
    // A short space takes the card down a size rather than drawing a fraction of a pixel.
    expect(cardScaleForHeight(448)).toBe(7);
    expect(cardScaleForHeight(447)).toBe(6);
    expect(cardScaleForHeight(100)).toBe(5);
  });
});
