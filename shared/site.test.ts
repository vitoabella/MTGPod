import { describe, expect, it } from "vitest";

import { BANNER_SCENES, CARD_BODIES, DEFAULT_PLAYER_CARD, POD_ACCENTS } from "./api";
import { BUILT_TROPHIES } from "./trophies";
import {
  FONT_CONTENT_TYPES,
  NO_SITE_SWITCHES,
  SITE_CHOICE_LISTS,
  fontFileNameOf,
  fontFormatOf,
  isOffered,
  siteOptionsOf,
  switchesProblem,
} from "./site";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("a font file, told from its first bytes", () => {
  it("knows the four formats the app accepts", () => {
    expect(fontFormatOf(bytes("wOF2padding"))).toBe("woff2");
    expect(fontFormatOf(bytes("wOFFpadding"))).toBe("woff");
    expect(fontFormatOf(bytes("OTTOpadding"))).toBe("opentype");
    expect(fontFormatOf(bytes("truepadding"))).toBe("truetype");
    // A TrueType file opens with its version number, 1.0.
    expect(fontFormatOf(new Uint8Array([0, 0, 0, 1, 0, 10]))).toBe("truetype");
  });

  it("refuses anything else, including a file too short to tell", () => {
    expect(fontFormatOf(bytes("<html>Not a font</html>"))).toBeNull();
    expect(fontFormatOf(bytes("wOf"))).toBeNull();
    expect(fontFormatOf(new Uint8Array(0))).toBeNull();
    expect(fontFormatOf(bytes("PK\u0003\u0004zip"))).toBeNull();
  });

  it("serves each format with its own content type", () => {
    expect(FONT_CONTENT_TYPES.woff2).toBe("font/woff2");
    expect(FONT_CONTENT_TYPES.truetype).toBe("font/ttf");
  });
});

describe("the name of an uploaded file", () => {
  it("keeps only the last part of a path, and no control characters", () => {
    expect(fontFileNameOf("C:\\Users\\Vito\\Fonts\\My Font.woff2", 120)).toBe("My Font.woff2");
    expect(fontFileNameOf("/home/vito/fonts/serif.ttf", 120)).toBe("serif.ttf");
    expect(fontFileNameOf("a\u0000b\u001fc.ttf", 120)).toBe("abc.ttf");
  });

  it("is cut to the length it is kept at, and is empty for an empty name", () => {
    expect(fontFileNameOf("x".repeat(200), 10)).toHaveLength(10);
    expect(fontFileNameOf("  ", 10)).toBe("");
    expect(fontFileNameOf("C:\\", 10)).toBe("");
  });
});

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
