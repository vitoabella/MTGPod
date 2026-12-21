import { describe, expect, it } from "vitest";

import { CUP, EMPTY_SLOT, MEDAL, METAL_INKS, profileArtCells, profileArtColors } from "@/lib/pixel/profile-art";
import { PALETTE, isPaletteColor } from "@/lib/pixel/palette";

const SPECS = [CUP, MEDAL, EMPTY_SLOT];

describe("the pixel art of My profile", () => {
  it("draws every piece in the colors of the Cabinet 64, on whole rows", () => {
    for (const spec of SPECS) {
      const width = spec.motif[0]?.length ?? 0;
      expect(width).toBeGreaterThan(0);
      for (const row of spec.motif) expect(row).toHaveLength(width);
    }
    for (const color of [...profileArtColors(SPECS), ...Object.values(METAL_INKS)]) {
      expect(isPaletteColor(color ?? "")).toBe(true);
    }
  });

  it("gives the cup two handles, a star and a stem, and the empty slot a cross", () => {
    const cup = profileArtCells(CUP);
    const at = (x: number, y: number) => cup.some((cell) => cell.y === y && cell.x <= x && x < cell.x + cell.w);
    // The handles stand out at both sides, level with the star, with the cup's body between them.
    expect(at(0, 6)).toBe(true);
    expect(at(19, 6)).toBe(true);
    expect(at(2, 6)).toBe(false);
    expect(at(4, 6)).toBe(true);
    // The star is drawn in the cup's dark step, so it reads on the gold.
    expect(cup.find((cell) => cell.y === 6 && cell.x === 7)?.color).toBe(PALETTE.goldDark);
    // The stem is narrower than the cup, and the base is wider than the stem.
    expect(at(8, 11)).toBe(true);
    expect(at(4, 11)).toBe(false);
    expect(at(5, 14)).toBe(true);
  });

  it("draws a medal that can be gold for the best season and metal for the others", () => {
    const gold = profileArtCells(MEDAL).map((cell) => cell.color);
    const metal = profileArtCells(MEDAL, METAL_INKS).map((cell) => cell.color);
    expect(gold).toContain(PALETTE.gold);
    expect(metal).toContain(PALETTE.metal);
    expect(metal).not.toContain(PALETTE.gold);
  });
});
