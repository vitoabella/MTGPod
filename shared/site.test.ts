import { describe, expect, it } from "vitest";

import { BANNER_SCENES, CARD_BODIES, DEFAULT_PLAYER_CARD, POD_ACCENTS } from "./api";
import { BUILT_TROPHIES } from "./trophies";
import {
  FONT_CONTENT_TYPES,
  NO_SITE_SWITCHES,
  PICTURE_ICON_SLOTS,
  PIXEL_ICON_SIZE,
  PIXEL_ICONS,
  SITE_CHOICE_LISTS,
  fontFileNameOf,
  fontFormatOf,
  isOffered,
  pixelIconProblem,
  pngProblem,
  siteOptionsOf,
  switchesProblem,
} from "./site";

/** A grid of `size` rows, each `size` cells of one color. */
function grid(color: string, size = PIXEL_ICON_SIZE): string[][] {
  return Array.from({ length: size }, () => new Array<string>(size).fill(color));
}

/** The start of a PNG file: its signature and its header, which declares the size of the picture. */
function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  bytes.set([0, 0, 0, 13], 8);
  bytes.set([...new TextEncoder().encode("IHDR")], 12);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

describe("a pixel icon", () => {
  it("is twelve rows of twelve cells, each a color of the palette or empty", () => {
    expect(pixelIconProblem(grid("gold"), "glyph")).toBeNull();
    const mixed = grid(".").map((row) => row.map((cell, index) => (index % 2 === 0 ? "ink" : cell)));
    expect(pixelIconProblem(mixed, "glyph")).toBeNull();
  });

  it("refuses a grid of the wrong shape, a color outside the palette, and an empty icon", () => {
    expect(pixelIconProblem(grid("gold", 11), "glyph")).toContain("12 rows");
    expect(pixelIconProblem(grid("gold").map((row) => row.slice(1)), "glyph")).toContain("12 cells");
    expect(pixelIconProblem(grid("hotpink"), "glyph")).toContain("not a color of the palette");
    expect(pixelIconProblem(grid("."), "glyph")).toContain("empty");
    expect(pixelIconProblem("gold", "glyph")).toContain("12 rows");
  });

  it("draws a card's symbol in one color only", () => {
    expect(pixelIconProblem(grid("ink"), "symbol")).toBeNull();
    const twoColors = grid("ink").map((row, y) => row.map((cell, x) => ((x + y) % 3 === 0 ? "cream" : cell)));
    expect(pixelIconProblem(twoColors, "symbol")).toContain("one color only");
    expect(pixelIconProblem(twoColors, "glyph")).toBeNull();
  });

  it("names every icon the app draws, once each", () => {
    const slots = PIXEL_ICONS.map((icon) => icon.slot);
    expect(new Set(slots).size).toBe(slots.length);
    expect(slots).toContain("glyph:dice");
    expect(slots).toContain("symbol:orbit");
    expect(PICTURE_ICON_SLOTS).toHaveLength(5);
  });
});

describe("the picture of an icon", () => {
  it("is a PNG whose header declares a size of at most 64 by 64", () => {
    expect(pngProblem(pngHeader(32, 32), 65_536, 64)).toBeNull();
    expect(pngProblem(pngHeader(64, 16), 65_536, 64)).toBeNull();
  });

  it("refuses another kind of file, a larger picture and a file too short to read", () => {
    expect(pngProblem(new TextEncoder().encode("<svg/>"), 65_536, 64)).toContain("not a PNG");
    expect(pngProblem(pngHeader(65, 16), 65_536, 64)).toContain("at most 64 by 64 pixels");
    expect(pngProblem(pngHeader(16, 0), 65_536, 64)).toContain("at most 64 by 64 pixels");
    // A limit under a kilobyte is spoken of in bytes, so it never reads as "0 KB".
    expect(pngProblem(pngHeader(16, 16), 16, 64)).toContain("at most 16 bytes");
    expect(pngProblem(pngHeader(16, 16), 65_536, 64)).toBeNull();
    expect(pngProblem(pngHeader(16, 16).slice(0, 20), 65_536, 64)).toContain("not a PNG");
  });
});

const bytes = (text: string) => new TextEncoder().encode(text);

describe("a font file, told from its first bytes", () => {
  it("knows the four formats the app accepts", () => {
    expect(fontFormatOf(bytes("wOF2padding"))).toBe("woff2");
    expect(fontFormatOf(bytes("wOFFpadding"))).toBe("woff");
    expect(fontFormatOf(bytes("OTTOpadding"))).toBe("opentype");
    expect(fontFormatOf(bytes("truepadding"))).toBe("truetype");
    // A TrueType file opens with its version number, 1.0, written as the bytes 00 01 00 00.
    // These are the first bytes of a real TrueType file (VT323-Regular.ttf).
    expect(fontFormatOf(new Uint8Array([0x00, 0x01, 0x00, 0x00, 0x00, 0x11, 0x01, 0x00, 0x00, 0x04, 0x00, 0x10]))).toBe(
      "truetype",
    );
    // The same bytes in another order are no version number that a font has.
    expect(fontFormatOf(new Uint8Array([0, 0, 0, 1, 0, 10]))).toBeNull();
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
