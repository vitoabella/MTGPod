import { describe, expect, it } from "vitest";

import { CARD_ARTS, CARD_BODIES, CARD_HAIRS, CARD_SKINS, POD_ACCENTS } from "@shared/api";

import { drawCardArt, cardArtColors, cardFigureLeft, cardArtLayout, CARD_ART_COLUMNS, CARD_ART_ROWS, unclaimedCardArtColors } from "@/lib/pixel/card-art";
import { avatarColors } from "@/lib/pixel/avatar";
import { EXPANSION_SYMBOLS, expansionSymbolFor, coreSymbolMarks, coreSymbolWidth } from "@/lib/pixel/set-symbols";
import { PALETTE, PALETTE_COLORS } from "@/lib/pixel/palette";

const colorsOf = (rows: readonly (readonly string[])[]): string[] => rows.flat().filter(Boolean);

describe("a player card's art", () => {
  it("fills its whole box in every place it can be set in", () => {
    expect(CARD_ARTS.length).toBeGreaterThanOrEqual(5);
    for (const art of CARD_ARTS) {
      const pen = drawCardArt(art);
      expect(pen.count(), art).toBe(CARD_ART_COLUMNS * CARD_ART_ROWS);
      for (const { color } of pen.shapes()) expect(PALETTE_COLORS.has(color), `${art}: ${color}`).toBe(true);
    }
  });

  it("draws the same art the same way every time", () => {
    const draw = () => JSON.stringify(drawCardArt("mountain").shapes());
    expect(draw()).toBe(draw());
  });

  it("stands the character in the middle, on the ground, inside the picture, in the palette", () => {
    const layout = cardArtLayout();
    expect(layout.frontStand).toBe(CARD_ART_ROWS - 3);
    expect(cardFigureLeft() + 16).toBeLessThanOrEqual(CARD_ART_COLUMNS);
    for (const accent of POD_ACCENTS) {
      const rows = cardArtColors("forest", { body: "broad", hair: "curly", skin: "blue" }, accent);
      expect(rows).toHaveLength(CARD_ART_ROWS);
      expect(rows.every((row) => row.length === CARD_ART_COLUMNS)).toBe(true);
      const shown = colorsOf(rows);
      // The character's own inks are over the scene.
      expect(shown).toContain(PALETTE.skyBlue);
      expect(shown).toContain(PALETTE.hair);
      for (const color of shown) expect(PALETTE_COLORS.has(color), color).toBe(true);
    }
  });

  it("draws every character's art in the palette", () => {
    for (const body of CARD_BODIES) {
      for (const hair of CARD_HAIRS) {
        for (const skin of CARD_SKINS) {
          const parts = { body, hair, skin };
          for (const color of colorsOf(avatarColors(parts, "gold"))) expect(PALETTE_COLORS.has(color), color).toBe(true);
        }
      }
    }
    for (const accent of POD_ACCENTS) {
      for (const color of colorsOf(unclaimedCardArtColors(accent))) expect(PALETTE_COLORS.has(color), color).toBe(true);
    }
  });

  it("draws the unclaimed art as a shadow in the Blind Eternities, asking in the accent", () => {
    const rows = unclaimedCardArtColors("red");
    const shown = colorsOf(rows);
    expect(shown).toContain("#ff7566");
    // The shadow's body is the scene's own dark, with its rim around it.
    expect(shown).toContain(PALETTE.deep);
    expect(shown).toContain(PALETTE.ether);
    expect(shown).toContain(PALETTE.black);
  });
});

describe("expansion symbols", () => {
  it("each fill their 12 by 12 grid, and none of them is blank", () => {
    expect(EXPANSION_SYMBOLS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(EXPANSION_SYMBOLS.map((symbol) => symbol.id)).size).toBe(EXPANSION_SYMBOLS.length);
    for (const symbol of EXPANSION_SYMBOLS) {
      const cells = symbol.shapes.flatMap((shape) => shape.rects).reduce((sum, rect) => sum + rect.w * rect.h, 0);
      expect(cells, symbol.id).toBeGreaterThan(30);
      for (const { rects } of symbol.shapes) {
        for (const rect of rects) {
          expect(rect.x, symbol.id).toBeGreaterThanOrEqual(0);
          expect(rect.y, symbol.id).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.w, symbol.id).toBeLessThanOrEqual(12);
          expect(rect.y + rect.h, symbol.id).toBeLessThanOrEqual(12);
        }
      }
    }
  });

  it("rolls a symbol for an owner that stays the same wherever the card opens", () => {
    expect(expansionSymbolFor("vito")).toEqual(expansionSymbolFor("vito"));
    expect(expansionSymbolFor("vito")).toEqual(expansionSymbolFor("vito"));
    // Different owners land on different symbols.
    const owners = Array.from({ length: 40 }, (_, index) => `player-${index}`);
    expect(new Set(owners.map((owner) => expansionSymbolFor(owner).id)).size).toBe(EXPANSION_SYMBOLS.length);
  });

  it("writes the season into the core-set symbol", () => {
    expect(coreSymbolWidth(1)).toBe(11);
    expect(coreSymbolWidth(12)).toBe(14);
    const one = coreSymbolMarks(1);
    expect(one).toHaveLength(9);
    expect(one.every((row) => row.length === 11)).toBe(true);
    // The plate's top and bottom, and the M and the 1 between them.
    expect(one[0]!.every((mark) => mark === "a")).toBe(true);
    expect(one[8]!.every((mark) => mark === "a")).toBe(true);
    // The M's two points, and the 1's foot.
    expect([one[2]![1], one[2]![5]]).toEqual(["a", "a"]);
    expect(one[6]!.slice(7, 10)).toEqual(["a", "a", "a"]);

    const twelve = coreSymbolMarks(12);
    expect(twelve.every((row) => row.length === 14)).toBe(true);
    // A second digit takes the three cells before the plate's right edge.
    expect(twelve[6]!.slice(11, 14)).toEqual(["a", "a", "a"]);
  });
});
