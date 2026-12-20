import { describe, expect, it } from "vitest";

import { CARD_BODIES, CARD_HAIRS, CARD_SKINS, POD_ACCENTS, type PodAccent } from "@shared/api";

import { clothFor } from "@/lib/banner/characters";
import {
  AVATAR_HEIGHT,
  avatarColors,
  avatarColorRange,
  avatarEyeInk,
  avatarMarks,
  avatarPortraitColors,
  avatarProblem,
  type AvatarParts,
} from "@/lib/pixel/avatar";
import { PALETTE, PALETTE_COLORS } from "@/lib/pixel/palette";

const PARTS: AvatarParts[] = [];
for (const body of CARD_BODIES) {
  for (const hair of CARD_HAIRS) {
    for (const skin of CARD_SKINS) PARTS.push({ body, hair, skin });
  }
}

const colorsOf = (rows: readonly (readonly string[])[]): string[] => rows.flat().filter(Boolean);

describe("a player card's character", () => {
  it("builds every body, hair and skin on a sound 16 by 24 grid", () => {
    expect(PARTS.length).toBe(CARD_BODIES.length * CARD_HAIRS.length * CARD_SKINS.length);
    expect(CARD_BODIES.length).toBeGreaterThanOrEqual(3);
    expect(CARD_HAIRS.length).toBeGreaterThanOrEqual(4);
    expect(CARD_SKINS.length).toBeGreaterThanOrEqual(6);
    for (const parts of PARTS) expect(avatarProblem(parts), `${parts.body} ${parts.hair} ${parts.skin}`).toBeNull();
  });

  // Every build in every accent: a long sweep, which needs more than the default five seconds in a full run.
  it("keeps to the Cabinet 64, whatever it is built from", () => {
    for (const color of avatarColorRange()) expect(PALETTE_COLORS.has(color), color).toBe(true);
    for (const parts of PARTS) {
      for (const accent of POD_ACCENTS) {
        for (const color of colorsOf(avatarColors(parts, accent))) {
          expect(PALETTE_COLORS.has(color), `${parts.body} ${parts.hair} ${parts.skin} in ${accent}: ${color}`).toBe(true);
        }
      }
    }
  }, 30_000);

  it("gives every part its own drawing, so each choice shows", () => {
    const drawing = (parts: AvatarParts, accent: PodAccent = "gold") =>
      avatarColors(parts, accent).map((row) => row.join(" ")).join("/");
    const base: AvatarParts = { body: "sturdy", hair: "short", skin: "light" };
    for (const body of CARD_BODIES) {
      expect(drawing({ ...base, body }) === drawing(base), body).toBe(body === base.body);
    }
    for (const hair of CARD_HAIRS) {
      expect(drawing({ ...base, hair }) === drawing(base), hair).toBe(hair === base.hair);
    }
    for (const skin of CARD_SKINS) {
      expect(drawing({ ...base, skin }) === drawing(base), skin).toBe(skin === base.skin);
    }
  });

  it("stands on the ground, in every build, with its head above its shoulders", () => {
    for (const parts of PARTS) {
      const marks = avatarMarks(parts);
      // Boots on the last row.
      expect(marks[AVATAR_HEIGHT - 1]!.some((mark) => mark !== "."), parts.body).toBe(true);
      // A face with two eyes, above what it wears.
      const eyes = marks.flatMap((row, index) => row.map((mark) => (mark === "e" ? index : -1))).filter((row) => row >= 0);
      expect(eyes, parts.hair).toHaveLength(2);
      const firstCloth = marks.findIndex((row) => row.includes("c"));
      expect(eyes[0]!).toBeLessThan(firstCloth);
    }
  });

  it("wears the accent of the name it stands for, and keeps its own skin", () => {
    const parts: AvatarParts = { body: "broad", hair: "long", skin: "green" };
    const gold = colorsOf(avatarColors(parts, "gold"));
    const blue = colorsOf(avatarColors(parts, "blue"));
    expect(gold).toContain(clothFor("gold").cloth);
    expect(blue).toContain(clothFor("blue").cloth);
    expect(blue).not.toContain(clothFor("gold").cloth);
    expect(gold).toContain(PALETTE.goblin);
    expect(blue).toContain(PALETTE.goblin);
  });

  it("cuts a 16 by 16 portrait of the head and shoulders from the figure itself", () => {
    for (const parts of PARTS) {
      const portrait = avatarPortraitColors(parts, "red");
      expect(portrait).toHaveLength(16);
      expect(portrait.every((row) => row.length === 16)).toBe(true);
      const shown = colorsOf(portrait);
      // Both the face and what it wears are in the portrait, and the portrait closes on an outline.
      expect(shown).toContain(avatarEyeInk(parts.skin));
      expect(shown).toContain(clothFor("red").cloth);
      expect(portrait[15]!.some(Boolean)).toBe(true);
      for (const color of shown) expect(PALETTE_COLORS.has(color), color).toBe(true);
    }
  });
});
