import { describe, expect, it } from "vitest";

import { PALETTE } from "@/lib/pixel/palette";
import { EMPTY_CELL } from "@shared/palette";

import { pixelIconFromImage, pixelIconPaths } from "./site-icons";

/** A picture of `width` by `height` in which every pixel is one flat color. */
function flat(width: number, height: number, color: [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) data.set(color, index * 4);
  return { width, height, data };
}

describe("how a pixel icon is drawn", () => {
  const cells = [
    [".", "gold", "."],
    ["ink", ".", "ink"],
  ];

  it("joins the cells of one color into one path, in the palette's own colors", () => {
    const paths = pixelIconPaths(cells);
    const gold = paths.find((path) => path.color === PALETTE.gold);

    expect(gold?.d).toBe("M1 0h1v1h-1z");
    expect(paths.find((path) => path.color === PALETTE.ink)?.d).toBe("M0 1h1v1h-1zM2 1h1v1h-1z");
    expect(paths).toHaveLength(2);
  });

  it("stamps every filled cell in one ink where the app stamps a glyph", () => {
    const paths = pixelIconPaths(cells, "rgb(1, 2, 3)");

    expect(paths).toEqual([{ color: "rgb(1, 2, 3)", d: "M1 0h1v1h-1zM0 1h1v1h-1zM2 1h1v1h-1z" }]);
    expect(pixelIconPaths([[EMPTY_CELL, EMPTY_CELL]])).toEqual([]);
  });

  it("draws a color it cannot name in the outline's ink, so nothing is left out", () => {
    expect(pixelIconPaths([["not-a-color"]])[0]?.color).toBe(PALETTE.ink);
  });
});

describe("a PNG as the grid of a pixel icon", () => {
  const GOLD = [0xf2, 0xc1, 0x4e, 255] as [number, number, number, number];

  it("names each pixel of a 12 by 12 picture, and leaves an empty one empty", () => {
    const image = flat(12, 12, GOLD);
    image.data.set([0, 0, 0, 0], 0);

    const grid = pixelIconFromImage(image);

    expect("cells" in grid).toBe(true);
    const cells = "cells" in grid ? grid.cells : [];
    expect(cells[0]?.[0]).toBe(EMPTY_CELL);
    expect(cells[0]?.[1]).toBe("gold");
    expect(cells).toHaveLength(12);
    expect(cells.every((row) => row.length === 12)).toBe(true);
  });

  it("refuses a picture of another size, a partly transparent pixel and a color outside the palette", () => {
    expect(pixelIconFromImage(flat(16, 16, GOLD))).toEqual({
      problem: "The picture is 16 by 16 pixels. Draw it 12 by 12, one pixel for each cell.",
    });

    const faint = flat(12, 12, GOLD);
    faint.data.set([0xf2, 0xc1, 0x4e, 128], (5 * 12 + 4) * 4);
    expect(pixelIconFromImage(faint)).toEqual({
      problem: "The pixel at column 5, row 6 is partly transparent. A cell is either full or empty.",
    });

    expect(pixelIconFromImage(flat(12, 12, [1, 2, 3, 255]))).toEqual({
      problem: "The pixel at column 1, row 1 is not a color of the palette.",
    });
  });
});
