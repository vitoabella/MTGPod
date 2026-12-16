import { describe, expect, it } from "vitest";

import {
  MANA_GLYPHS,
  MANA_ICON_COLORS,
  MANA_INKS,
  MANA_LABELS,
  isManaIconColor,
  manaGlyph,
} from "./mana-glyphs";
import { SET_GLYPHS } from "./set-glyphs";
import { setGlyph } from "./set-symbol";

describe("mana symbols", () => {
  it("has a symbol, an ink and a spoken name for every mana color", () => {
    expect(MANA_ICON_COLORS).toEqual(["W", "U", "B", "R", "G", "C"]);

    for (const color of MANA_ICON_COLORS) {
      expect(MANA_GLYPHS[color]).toMatch(/^[\uE000-\uF8FF]$/);
      expect(MANA_INKS[color]).toMatch(/^#[0-9a-f]{6}$/);
      expect(MANA_LABELS[color]).toMatch(/mana$/);
    }

    expect(new Set(Object.values(MANA_GLYPHS)).size).toBe(MANA_ICON_COLORS.length);
    expect(new Set(Object.values(MANA_INKS)).size).toBe(MANA_ICON_COLORS.length);
  });

  it("reads a color by its letter and refuses anything else", () => {
    expect(manaGlyph("w")).toBe(MANA_GLYPHS.W);
    expect(manaGlyph("B")).toBe(MANA_GLYPHS.B);
    expect(manaGlyph("X")).toBeNull();
    expect(manaGlyph("")).toBeNull();
    expect(isManaIconColor("C")).toBe(true);
    expect(isManaIconColor("toString")).toBe(false);
  });
});

describe("set symbols", () => {
  it("draws a glyph for the codes the Keyrune font knows", () => {
    for (const code of ["m21", "2x2", "dsk", "con", "soa-jpn"]) {
      expect(setGlyph(code)).toMatch(/^[\uE000-\uF8FF]$/);
    }
    expect(setGlyph("2X2")).toBe(SET_GLYPHS["2x2"]);
    expect(setGlyph("  m21  ")).toBe(SET_GLYPHS.m21);
  });

  it("draws nothing for a code the font does not know", () => {
    expect(setGlyph("zzz")).toBeNull();
    expect(setGlyph("not-a-set")).toBeNull();
    expect(setGlyph("")).toBeNull();
    expect(setGlyph("   ")).toBeNull();
    expect(setGlyph(null)).toBeNull();
    expect(setGlyph(undefined)).toBeNull();
    expect(setGlyph("toString")).toBeNull();
  });
});
