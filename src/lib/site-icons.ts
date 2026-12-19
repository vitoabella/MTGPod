/**
 * The uploaded icons of the site: how a pixel icon is drawn, and how a PNG
 * chosen on the Admin page becomes the grid of palette names the API keeps.
 *
 * An uploaded pixel icon is a 12 by 12 grid of palette names. It is drawn
 * by the same code as the app's own glyphs: one path for each color. Where
 * the app stamps a glyph in a single ink, an uploaded one is stamped from
 * its shape alone, so every filled cell takes that ink.
 */
import { PALETTE } from "@/lib/pixel/palette";
import { EMPTY_CELL, type PaletteName } from "@shared/palette";
import { PIXEL_ICON_SIZE, type PixelIconCells } from "@shared/site";

/** One color's part of an icon: the color, and the path that fills its cells. */
export type IconPath = { color: string; d: string };

/**
 * The paths that draw a pixel icon: one for each color it uses, like the
 * app's own glyph. With `stamp`, every filled cell is drawn in that one ink.
 */
export function pixelIconPaths(cells: PixelIconCells, stamp?: string): IconPath[] {
  const byColor = new Map<string, string>();
  cells.forEach((row, y) => {
    row.forEach((name, x) => {
      if (name === EMPTY_CELL) return;
      const color = stamp ?? PALETTE[name as PaletteName] ?? PALETTE.ink;
      byColor.set(color, (byColor.get(color) ?? "") + `M${x} ${y}h1v1h-1z`);
    });
  });
  return [...byColor].map(([color, d]) => ({ color, d }));
}

/** A picture as the browser read it: its size, and its pixels as red, green, blue and alpha. */
export type ReadImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

/** The palette by its color, so a pixel's color can be named. */
const NAME_OF_COLOR = new Map<string, PaletteName>(
  (Object.entries(PALETTE) as [PaletteName, string][]).map(([name, hex]) => [hex.toLowerCase(), name]),
);

function hexOf(red: number, green: number, blue: number): string {
  const two = (value: number) => value.toString(16).padStart(2, "0");
  return `#${two(red)}${two(green)}${two(blue)}`;
}

/**
 * The grid for a picture that is exactly the size of a pixel icon, or the
 * reason it cannot be one: one pixel for each cell, each pixel either empty
 * or exactly a color of the palette.
 */
export function pixelIconFromImage(image: ReadImage): { cells: string[][] } | { problem: string } {
  if (image.width !== PIXEL_ICON_SIZE || image.height !== PIXEL_ICON_SIZE) {
    return {
      problem: `The picture is ${image.width} by ${image.height} pixels. Draw it ${PIXEL_ICON_SIZE} by ${PIXEL_ICON_SIZE}, one pixel for each cell.`,
    };
  }

  const cells: string[][] = [];
  for (let y = 0; y < PIXEL_ICON_SIZE; y += 1) {
    const row: string[] = [];
    for (let x = 0; x < PIXEL_ICON_SIZE; x += 1) {
      const at = (y * image.width + x) * 4;
      const red = image.data[at] ?? 0;
      const green = image.data[at + 1] ?? 0;
      const blue = image.data[at + 2] ?? 0;
      const alpha = image.data[at + 3] ?? 0;
      const place = `column ${x + 1}, row ${y + 1}`;

      if (alpha === 0) {
        row.push(EMPTY_CELL);
        continue;
      }
      if (alpha !== 255) {
        return { problem: `The pixel at ${place} is partly transparent. A cell is either full or empty.` };
      }
      const name = NAME_OF_COLOR.get(hexOf(red, green, blue));
      if (!name) return { problem: `The pixel at ${place} is not a color of the palette.` };
      row.push(name);
    }
    cells.push(row);
  }
  return { cells };
}

/** Reads a PNG file as its pixels, without smoothing, so each pixel is kept as it was drawn. */
export async function readPng(file: Blob): Promise<ReadImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("This browser cannot read that picture.");
    context.imageSmoothingEnabled = false;
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
