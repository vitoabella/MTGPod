import { describe, expect, it } from "vitest";

import {
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  POD_ACCENTS,
  type ManaColor,
  type PlayerCard,
} from "@shared/api";
import { BUILT_TROPHIES } from "@shared/trophies";

import { badgeFor, BADGE_SPECS } from "@/lib/awards/badges";
import { SCENES, drawScene } from "@/lib/banner/scenes";
import { blankFigureRows, blankPortraitRows, playerFigureRows, playerPortraitRows } from "@/lib/pixel/face";
import { GLYPH_NAMES, glyphCells, stampInks } from "@/lib/pixel/glyphs";
import { frameFor } from "@/lib/pixel/frame";
import { PALETTE, PALETTE_COLORS, isPaletteColor } from "@/lib/pixel/palette";
import { drawStage, STAGE_ROWS } from "@/lib/pixel/stage";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";

const colorsOf = (rows: readonly (readonly string[])[]): string[] => rows.flat().filter(Boolean);

/** Every card there can be, by body, hair and skin. */
function everyCard(): PlayerCard[] {
  const cards: PlayerCard[] = [];
  for (const body of CARD_BODIES) {
    for (const hair of CARD_HAIRS) {
      for (const skin of CARD_SKINS) cards.push({ body, hair, skin, art: "void", colors: [], flavor: null });
    }
  }
  return cards;
}

describe("the Cabinet 64", () => {
  it("holds sixty-four colors, and no two of them are the same", () => {
    const colors = Object.values(PALETTE);
    expect(colors).toHaveLength(64);
    expect(new Set(colors).size).toBe(64);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("keeps the design tokens and the five mana colors", () => {
    expect(PALETTE.deep).toBe("#0a0a0f");
    expect(PALETTE.cream).toBe("#f4efdc");
    expect(PALETTE.gold).toBe("#f2c14e");
    expect(PALETTE.manaR).toBe("#ef4b3a");
    expect(PALETTE.manaW).toBe("#f1ead0");
    expect(PALETTE.manaU).toBe("#3b9ae1");
    expect(PALETTE.black).toBe("#1d1b22");
    expect(PALETTE.manaG).toBe("#3fa65b");
  });
});

describe("pixel art that keeps to the palette", () => {
  it("drew no color outside it", () => {
    expect(isPaletteColor("#0b0a10")).toBe(true);
    expect(isPaletteColor("#0B0A10")).toBe(true);
    expect(isPaletteColor("#ff00ff")).toBe(false);
    expect(PALETTE_COLORS.size).toBe(64);
  });

  // Every card in every accent: a long sweep, which needs more than the default five seconds in a full run.
  it("builds every character from its card, in every accent, in the palette, and gives the blank slate its question", () => {
    expect(everyCard()).toHaveLength(CARD_BODIES.length * CARD_HAIRS.length * CARD_SKINS.length);
    for (const card of everyCard()) {
      for (const accent of POD_ACCENTS) {
        const portrait = playerPortraitRows({ card }, accent);
        expect(portrait, `${card.body} ${card.hair} ${card.skin} ${accent}`).toHaveLength(16);
        expect(portrait.every((row) => row.length === 16), `${card.body} ${card.hair} ${card.skin}`).toBe(true);
        const face = colorsOf(portrait);
        expect(face.length).toBeGreaterThan(120);
        for (const color of face) {
          expect(PALETTE_COLORS.has(color), `${card.body} ${card.hair} ${card.skin} ${accent}: ${color}`).toBe(true);
        }
      }
      const figure = playerFigureRows({ card }, "gold");
      expect(figure).toHaveLength(24);
      expect(figure.every((row) => row.length === 16)).toBe(true);
      for (const color of colorsOf(figure)) {
        expect(PALETTE_COLORS.has(color), `${card.body} ${card.hair} ${card.skin}: ${color}`).toBe(true);
      }
    }

    for (const accent of POD_ACCENTS) {
      const portrait = colorsOf(blankPortraitRows(accent));
      // The blank slate asks its question in the accent, on a dark silhouette.
      expect(portrait).toContain(ACCENT_APPEARANCE[accent].color);
      expect(portrait).toContain(PALETTE.ink);
      for (const color of portrait) expect(PALETTE_COLORS.has(color), `blank slate in ${accent}: ${color}`).toBe(true);
      // Taller than a character by the question mark's rows.
      expect(blankFigureRows(accent)).toHaveLength(24 + 7);
      for (const color of colorsOf(blankFigureRows(accent))) {
        expect(PALETTE_COLORS.has(color), `blank figure in ${accent}: ${color}`).toBe(true);
      }
    }
  }, 30_000);

  it("draws a character the same way every time, and tells bodies and hair apart", () => {
    const card: PlayerCard = { body: "sturdy", hair: "short", skin: "light", art: "void", colors: [], flavor: null };
    expect(playerFigureRows({ card }, "gold")).toEqual(playerFigureRows({ card: { ...card } }, "gold"));
    const bodies = CARD_BODIES.map((body) => JSON.stringify(playerFigureRows({ card: { ...card, body } }, "gold")));
    expect(new Set(bodies).size).toBe(CARD_BODIES.length);
    const hairs = CARD_HAIRS.map((hair) => JSON.stringify(playerPortraitRows({ card: { ...card, hair } }, "gold")));
    expect(new Set(hairs).size).toBe(CARD_HAIRS.length);
    // The cloth follows the accent; the skin does not.
    expect(colorsOf(playerFigureRows({ card }, "gold"))).toContain(PALETTE.gold);
    expect(colorsOf(playerFigureRows({ card }, "blue"))).toContain(PALETTE.skyBlue);
    expect(colorsOf(playerFigureRows({ card }, "blue"))).toContain(PALETTE.skin);
  });

  it("draws every trophy's every step, and every glyph, in the palette", () => {
    expect(Object.keys(BADGE_SPECS).length).toBeGreaterThan(0);
    for (const trophy of BUILT_TROPHIES) {
      for (let tier = 0; tier < 5; tier += 1) {
        for (const cell of badgeFor(trophy.id, tier).cells) {
          expect(PALETTE_COLORS.has(cell.color), `${trophy.id} step ${tier}: ${cell.color}`).toBe(true);
        }
      }
    }
    for (const name of GLYPH_NAMES) {
      const cells = glyphCells(name);
      expect(Math.max(...cells.map((cell) => cell.x + cell.w)), name).toBeLessThanOrEqual(12);
      expect(Math.max(...cells.map((cell) => cell.y)), name).toBeLessThanOrEqual(11);
      for (const cell of cells) expect(PALETTE_COLORS.has(cell.color), `${name}: ${cell.color}`).toBe(true);
      expect(glyphCells(name, stampInks(PALETTE.cream)).every((cell) => cell.color === PALETTE.cream), name).toBe(true);
    }
    // A trophy's own motif serves as a glyph too.
    expect(glyphCells("turn-1-sol-ring").length).toBeGreaterThan(0);
  });

  it("draws every scene, and a stage in one, in the palette", () => {
    for (const scene of SCENES) {
      expect(PALETTE_COLORS.has(scene.shade), `${scene.id} shade`).toBe(true);
      expect(PALETTE_COLORS.has(scene.shadow.body), `${scene.id} shadow`).toBe(true);
      expect(PALETTE_COLORS.has(scene.shadow.rim), `${scene.id} rim`).toBe(true);
      for (const shape of drawScene(scene, 160, 40).shapes()) {
        expect(PALETTE_COLORS.has(shape.color), `${scene.id}: ${shape.color}`).toBe(true);
      }
    }

    const card: PlayerCard = { body: "slim", hair: "long", skin: "green", art: "void", colors: [], flavor: null };
    const figures = [playerFigureRows({ card }, "red"), blankFigureRows("blue")];
    for (const scene of ["plains", "city"] as const) {
      const drawing = drawStage({ scene, figures, facing: true, emblem: "links", width: 76, height: STAGE_ROWS });
      expect(drawing.width).toBeGreaterThanOrEqual(76);
      expect(drawing.layers).toHaveLength(2);
      const colors = [
        ...drawing.background.map((shape) => shape.color),
        ...drawing.layers.flatMap((layer) => layer.shapes.map((shape) => shape.color)),
      ];
      expect(colors.length).toBeGreaterThan(5);
      for (const color of colors) expect(PALETTE_COLORS.has(color), `${scene} stage: ${color}`).toBe(true);
    }
  });

  it("draws the pod accents' frames and the commanders' frames in the palette", () => {
    for (const accent of POD_ACCENTS) {
      for (const color of [ACCENT_APPEARANCE[accent].color, ACCENT_APPEARANCE[accent].light, ACCENT_APPEARANCE[accent].dark]) {
        expect(PALETTE_COLORS.has(color), `${accent}: ${color}`).toBe(true);
      }
    }
    const identities: ManaColor[][] = [[], ["W"], ["U"], ["B"], ["R"], ["G"], ["W", "U"], ["W", "U", "B", "R", "G"]];
    for (const identity of identities) {
      const frame = frameFor(identity);
      expect(frame.light).not.toBe(frame.mid);
      expect(frame.dark).not.toBe(frame.mid);
      for (const color of Object.values(frame)) expect(PALETTE_COLORS.has(color), `${identity.join("")}: ${color}`).toBe(true);
    }
  });
});
