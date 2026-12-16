/**
 * A small pixel canvas for the player's banner.
 *
 * Every cell holds one flat color or nothing, and neighbors of one color are
 * merged into runs before drawing, so a whole scene costs a few hundred
 * rectangles rather than thousands. Nothing here draws a curve, a gradient or
 * a half cell: the cabinet draws whole pixels.
 */

export type PixelRect = { x: number; y: number; w: number; h: number };

/** Every cell of one color, merged into horizontal runs. Colors keep their first-painted order. */
export type PixelShapes = { color: string; rects: PixelRect[] }[];

export class Pen {
  readonly width: number;
  readonly height: number;
  private readonly cells: string[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = new Array<string>(width * height).fill("");
  }

  /** Paints one cell. A cell outside the canvas is ignored. */
  set(x: number, y: number, color: string): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.cells[y * this.width + x] = color;
  }

  /** Erases one cell. */
  clear(x: number, y: number): void {
    this.set(x, y, "");
  }

  get(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return "";
    return this.cells[y * this.width + x];
  }

  /** A filled block. Parts outside the canvas are clipped. */
  rect(x: number, y: number, width: number, height: number, color: string): void {
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) this.set(column, row, color);
    }
  }

  /** A horizontal run from `from` to `to`, both included. */
  line(from: number, to: number, y: number, color: string): void {
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    for (let x = start; x <= end; x += 1) this.set(x, y, color);
  }

  /**
   * Copies rows of marks onto the canvas. Each mark is looked up in `colors`;
   * a mark that is missing there, or `""`, leaves the cell as it is. This is
   * how a sprite stands over the scene it is placed in.
   */
  stamp(x: number, y: number, rows: readonly (readonly string[])[], colors: Readonly<Record<string, string>>): void {
    rows.forEach((row, offsetY) => {
      row.forEach((mark, offsetX) => {
        const color = colors[mark];
        if (color) this.set(x + offsetX, y + offsetY, color);
      });
    });
  }

  /** Copies rows of colors onto the canvas; an empty color leaves the cell as it is. */
  paint(x: number, y: number, rows: readonly (readonly string[])[]): void {
    rows.forEach((row, offsetY) => {
      row.forEach((color, offsetX) => {
        if (color) this.set(x + offsetX, y + offsetY, color);
      });
    });
  }

  /** The painted cells as merged runs, grouped by color. */
  shapes(): PixelShapes {
    const byColor = new Map<string, PixelRect[]>();
    for (let y = 0; y < this.height; y += 1) {
      let x = 0;
      while (x < this.width) {
        const color = this.cells[y * this.width + x];
        if (!color) {
          x += 1;
          continue;
        }
        let end = x + 1;
        while (end < this.width && this.cells[y * this.width + end] === color) end += 1;
        let rects = byColor.get(color);
        if (!rects) {
          rects = [];
          byColor.set(color, rects);
        }
        rects.push({ x, y, w: end - x, h: 1 });
        x = end;
      }
    }
    return [...byColor].map(([color, rects]) => ({ color, rects }));
  }

  /** How many cells are painted, for tests. */
  count(): number {
    return this.cells.filter(Boolean).length;
  }
}
