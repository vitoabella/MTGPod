import { describe, expect, it } from "vitest";

import {
  SPRITE_GRID,
  spriteForCard,
  spriteSignature,
  type SpriteCard,
} from "./commander-sprite";

function card(id: string, name: string, colorIdentity: SpriteCard["colorIdentity"]): SpriteCard {
  return { id, name, colorIdentity };
}

/** A seeded spread of made-up commanders, so the sample never depends on Scryfall. */
const SAMPLE: SpriteCard[] = Array.from({ length: 240 }, (_, index) => {
  const colors = [["W"], ["U"], ["B"], ["R"], ["G"], ["W", "U"], ["B", "R"], ["G", "W"], [], ["W", "U", "B"]][
    index % 10
  ] as SpriteCard["colorIdentity"];
  return {
    id: `scryfall-${(index * 2654435761).toString(36)}`,
    name: `Commander ${index}`,
    colorIdentity: colors,
  };
});

describe("commander sprites", () => {
  it("draws the same sprite for the same card every time", () => {
    const first = spriteForCard(card("1d9f8c", "Atraxa, Praetors' Voice", ["W", "U", "B", "G"]));
    const second = spriteForCard(card("1d9f8c", "Atraxa, Praetors' Voice", ["W", "U", "B", "G"]));

    expect(spriteSignature(second)).toBe(spriteSignature(first));
    expect(second.palette).toEqual(first.palette);
    expect(second.traits).toEqual(first.traits);
  });

  it("gives different cards different creatures", () => {
    const signatures = new Set(SAMPLE.map((entry) => spriteSignature(spriteForCard(entry))));
    expect(signatures.size).toBe(SAMPLE.length);

    const nameOnly = spriteForCard(card("same-id", "Krenko", ["R"]));
    const renamed = spriteForCard(card("same-id", "Krenko, Mob Boss", ["R"]));
    expect(spriteSignature(renamed)).not.toBe(spriteSignature(nameOnly));
  });

  it("keeps every cell on the 16 by 16 grid, once each", () => {
    for (const entry of SAMPLE) {
      const spec = spriteForCard(entry);
      const seen = new Set<string>();
      for (const cell of spec.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(0);
        expect(cell.y).toBeGreaterThanOrEqual(0);
        expect(cell.x).toBeLessThan(SPRITE_GRID);
        expect(cell.y).toBeLessThan(SPRITE_GRID);
        expect(seen.has(`${cell.x},${cell.y}`)).toBe(false);
        seen.add(`${cell.x},${cell.y}`);
      }
      expect(spec.cells.length).toBeGreaterThan(20);
      expect(spec.cells.some((cell) => cell.tint === "eye")).toBe(true);
    }
  });

  it("paints a colored commander in its own mana colors", () => {
    expect(spriteForCard(card("a", "Elesh Norn", ["W"])).palette.body).toBe("#f1ead0");
    expect(spriteForCard(card("b", "Teferi", ["U"])).palette.body).toBe("#3b9ae1");
    expect(spriteForCard(card("c", "K'rrik", ["B"])).palette.body).toBe("#6b6478");
    expect(spriteForCard(card("d", "Krenko", ["R"])).palette.body).toBe("#ef4b3a");
    expect(spriteForCard(card("e", "Yisan", ["G"])).palette.body).toBe("#3fa65b");

    const mono = spriteForCard(card("f", "Krenko", ["R"]));
    expect(mono.colors).toEqual(["R"]);
    expect(mono.palette.accent).toBe("#ff9384");
  });

  it("puts a second and third color into the body of a multicolor commander", () => {
    const two = spriteForCard(card("g", "Niv-Mizzet", ["U", "R"]));
    expect(two.colors).toEqual(["U", "R"]);
    expect(two.palette.body).toBe("#3b9ae1");
    expect(two.palette.accent).toBe("#ef4b3a");
    expect(two.cells.some((cell) => cell.tint === "accent")).toBe(true);

    const three = spriteForCard(card("h", "Rafiq", ["G", "W", "U"]));
    expect(three.colors).toEqual(["G", "W", "U"]);
    expect(new Set(Object.values(three.palette).slice(0, 4)).size).toBe(4);

    const five = spriteForCard(card("i", "Child of Alara", ["W", "U", "B", "R", "G"]));
    expect(five.colors).toEqual(["W", "U", "B"]);
  });

  it("draws a colorless commander in grays, with no mana color", () => {
    const colorless = spriteForCard(card("j", "Karn, Silver Golem", []));
    expect(colorless.colors).toEqual([]);

    const manaBodies = ["#f1ead0", "#3b9ae1", "#6b6478", "#ef4b3a", "#3fa65b"];
    for (const tint of ["body", "shade", "accent", "trim"] as const) {
      const [red, green, blue] = [1, 3, 5].map((offset) =>
        Number.parseInt(colorless.palette[tint].slice(offset, offset + 2), 16),
      );
      expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThanOrEqual(40);
      expect(manaBodies).not.toContain(colorless.palette[tint]);
    }
  });
});
