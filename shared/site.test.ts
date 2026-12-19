import { describe, expect, it } from "vitest";

import { BANNER_SCENES, CARD_BODIES, DEFAULT_PLAYER_CARD, POD_ACCENTS } from "./api";
import { BUILT_TROPHIES } from "./trophies";
import { NO_SITE_SWITCHES, SITE_CHOICE_LISTS, isOffered, siteOptionsOf, switchesProblem } from "./site";

describe("what the site offers", () => {
  it("offers every choice while nothing is switched off", () => {
    const options = siteOptionsOf(NO_SITE_SWITCHES);

    expect(options.accents).toEqual([...POD_ACCENTS]);
    expect(options.places).toEqual([...BANNER_SCENES]);
    expect(options.bodies).toEqual([...CARD_BODIES]);
    expect(options.trophies).toEqual(BUILT_TROPHIES.map((trophy) => trophy.id));
    expect(isOffered(options, "accents", "red")).toBe(true);
  });

  it("takes a switched-off choice out of its list and out of no other", () => {
    const options = siteOptionsOf({ ...NO_SITE_SWITCHES, accents: ["red"], trophies: ["the-99"] });

    expect(options.accents).not.toContain("red");
    expect(options.accents).toHaveLength(POD_ACCENTS.length - 1);
    expect(options.patterns).toEqual(siteOptionsOf(NO_SITE_SWITCHES).patterns);
    expect(options.trophies).not.toContain("the-99");
    expect(isOffered(options, "accents", "red")).toBe(false);
    expect(isOffered(options, "accents", "blue")).toBe(true);
  });

  it("names a default for every list, and that default is a choice of the list", () => {
    for (const list of SITE_CHOICE_LISTS) {
      expect(list.choices).toContain(list.defaultChoice);
    }
    expect(SITE_CHOICE_LISTS.find((list) => list.key === "skins")?.defaultChoice).toBe(DEFAULT_PLAYER_CARD.skin);
  });

  it("refuses to switch off the choice every pod or card starts with, and nothing else", () => {
    expect(switchesProblem({ ...NO_SITE_SWITCHES, accents: ["red", "green"] })).toBeNull();
    expect(switchesProblem({ ...NO_SITE_SWITCHES, places: ["city"] })).toBeNull();

    const gold = switchesProblem({ ...NO_SITE_SWITCHES, accents: ["gold"] });
    expect(gold?.list).toBe("accents");
    expect(gold?.message).toContain("Gold");

    const voidPlace = switchesProblem({ ...NO_SITE_SWITCHES, places: ["void"] });
    expect(voidPlace?.message).toContain("Blind Eternities");
    expect(switchesProblem({ ...NO_SITE_SWITCHES, bodies: ["sturdy"] })?.list).toBe("bodies");
    expect(switchesProblem({ ...NO_SITE_SWITCHES, trophies: ["rule-0"] })).toBeNull();
  });
});
