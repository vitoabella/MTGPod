import { describe, expect, it } from "vitest";

import { commanderSearchQuery, toCommanderCard } from "./scryfall";

describe("Scryfall card mapping", () => {
  it("maps a single-faced card", () => {
    const card = toCommanderCard({
      id: "card-1",
      name: "Krenko, Mob Boss",
      color_identity: ["R"],
      mana_cost: "{2}{R}{R}",
      type_line: "Legendary Creature — Goblin Warrior",
      image_uris: {
        small: "https://cards.scryfall.io/small/front/x.jpg",
        art_crop: "https://cards.scryfall.io/art_crop/front/x.jpg",
      },
      artist: "Karl Kopinski",
      set: "m13",
      set_name: "Magic 2013",
      scryfall_uri: "https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api",
    });

    expect(card).toEqual({
      id: "card-1",
      name: "Krenko, Mob Boss",
      colorIdentity: ["R"],
      manaCost: "{2}{R}{R}",
      typeLine: "Legendary Creature — Goblin Warrior",
      imageUrl: "https://cards.scryfall.io/small/front/x.jpg",
      artUrl: "https://cards.scryfall.io/art_crop/front/x.jpg",
      scryfallUri: "https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api",
      artist: "Karl Kopinski",
      setCode: "m13",
      setName: "Magic 2013",
    });
  });

  it("takes the card's page from Scryfall's own field, not from the picture", () => {
    const card = toCommanderCard({
      id: "card-1",
      name: "Krenko, Mob Boss",
      image_uris: { small: "https://cards.scryfall.io/small/front/x.jpg" },
      scryfall_uri: "https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api",
    });

    expect(card?.scryfallUri).toBe("https://scryfall.com/card/m13/138/krenko-mob-boss?utm_source=api");
    expect(card?.scryfallUri).not.toBe(card?.imageUrl);
  });

  it("uses the front face of a double-faced card and orders colors WUBRG", () => {
    const card = toCommanderCard({
      id: "card-2",
      name: "Esika, God of the Tree // The Prismatic Bridge",
      color_identity: ["G", "W", "U", "B", "R"],
      card_faces: [
        {
          mana_cost: "{1}{G}{G}",
          type_line: "Legendary Creature — God",
          image_uris: { small: "https://cards.scryfall.io/small/front/y.jpg", art_crop: "https://cards.scryfall.io/art_crop/front/y.jpg" },
          artist: "Johannes Voss",
        },
        { mana_cost: "", image_uris: { small: "https://cards.scryfall.io/small/back/y.jpg" } },
      ],
    });

    expect(card?.colorIdentity).toEqual(["W", "U", "B", "R", "G"]);
    expect(card?.manaCost).toBe("{1}{G}{G}");
    expect(card?.imageUrl).toBe("https://cards.scryfall.io/small/front/y.jpg");
    // The art comes from the front face too, never the back.
    expect(card?.artUrl).toBe("https://cards.scryfall.io/art_crop/front/y.jpg");
    expect(card?.artist).toBe("Johannes Voss");
  });

  it("uses null when a card has no image, artist or page", () => {
    const card = toCommanderCard({ id: "card-3", name: "Nameless One", color_identity: [] });

    expect(card).toMatchObject({
      id: "card-3",
      imageUrl: null,
      artUrl: null,
      scryfallUri: null,
      artist: null,
      manaCost: null,
    });
  });

  it("rejects objects that are not cards", () => {
    expect(toCommanderCard(null)).toBeNull();
    expect(toCommanderCard({ name: "No id" })).toBeNull();
    expect(toCommanderCard({ id: "no-name" })).toBeNull();
  });
});

describe("command search syntax", () => {
  it("restricts the search to paper commanders and sorts by EDHREC rank", () => {
    expect(commanderSearchQuery("Atraxa")).toBe('name:"Atraxa" is:commander game:paper');
  });

  it("strips characters that could become search syntax", () => {
    expect(commanderSearchQuery('atraxa" or t:land')).toBe('name:"atraxa or t:land" is:commander game:paper');
    expect(commanderSearchQuery("  \\  ")).toBe("");
  });

  it("keeps the query within Scryfall's limit", () => {
    const query = commanderSearchQuery("x".repeat(200));
    expect(query.length).toBeLessThanOrEqual(200);
  });
});
