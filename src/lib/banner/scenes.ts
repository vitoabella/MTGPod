/**
 * The scenes a banner can be set in.
 *
 * A scene is drawn cell by cell into a `Pen`: flat bands of sky, a far layer
 * on the horizon, and a ground with a darker strip along the bottom edge where
 * the figures stand. Everything is placed from a hash of the scene's name, so
 * a scene always looks the same. Ranges and skylines are laid from the left
 * edge outward, so a wider banner extends them; what stands beside the
 * figures is placed relative to the center, where the figures stand.
 */

import type { BannerScene } from "@shared/api";

import { Pen } from "./pen";
import { hashUnit, makeRandom, seedHash } from "./random";

/** Where the parts of a scene sit, counted from its bottom edge. */
export type SceneLayout = {
  /** The last row of the far layer. The ground starts under it. */
  horizon: number;
  /** The row the front figures stand on: their shadow sits here. */
  frontStand: number;
  /** The row the figures a little further back stand on. */
  backStand: number;
};

export function layoutFor(rows: number): SceneLayout {
  const frontStand = rows - 3;
  return { horizon: Math.max(10, frontStand - 12), frontStand, backStand: frontStand - 4 };
}

export type SceneDefinition = {
  id: BannerScene;
  label: string;
  /** The flat shadow under a figure's feet. */
  shade: string;
  /** The blank slate on this scene: its body, and the rim that outlines it. */
  shadow: { body: string; rim: string };
  draw(pen: Pen, layout: SceneLayout): void;
};

type Ground = { back: string; front: string; edge: string; lip: string };

/** Flat bands of sky sharing the rows above `bottom`. */
function sky(pen: Pen, bands: readonly string[], bottom: number): void {
  const rows = bottom + 1;
  bands.forEach((color, index) => {
    const from = Math.round((index * rows) / bands.length);
    const to = Math.round(((index + 1) * rows) / bands.length) - 1;
    pen.rect(0, from, pen.width, to - from + 1, color);
  });
}

/** A disc of whole cells. */
function disc(pen: Pen, cx: number, cy: number, radius: number, color: string): void {
  for (let y = -radius; y <= radius; y += 1) {
    for (let x = -radius; x <= radius; x += 1) {
      if (x * x + y * y <= radius * radius + radius * 0.6) pen.set(cx + x, cy + y, color);
    }
  }
}

/** A cloud with a shaded underside. */
function cloud(pen: Pen, x: number, y: number, width: number, top: string, underside: string): void {
  pen.rect(x + 2, y, width - 4, 1, top);
  pen.rect(x, y + 1, width, 2, top);
  pen.rect(x + 1, y + 3, width - 2, 1, underside);
}

/** A stepped peak standing on `base`: its left side is lit, its right side in shade. */
function peak(pen: Pen, left: number, base: number, width: number, height: number, shade: string, lit: string, seed = 0): void {
  const middle = left + Math.floor(width / 2);
  for (let row = 0; row < height; row += 1) {
    const y = base - height + row + 1;
    const half = Math.min(Math.floor(width / 2), Math.round(((row + 1) * (width / 2)) / height));
    const lean = seed !== 0 && row % 3 === 1 ? (hashUnit(seed, row) < 0.5 ? -1 : 1) : 0;
    pen.line(middle + lean - half, middle + lean - 1, y, lit);
    pen.set(middle + lean, y, lit);
    pen.line(middle + lean + 1, middle + lean + half, y, shade);
  }
}

/** A round tree: a trunk under a block of leaves with its corners cut. */
function tree(pen: Pen, x: number, base: number, size: number, leaves: string, leavesDark: string, trunk: string): void {
  pen.rect(x, base - size, 2, size, trunk);
  const width = size + 4;
  const height = size + 1;
  const left = x + 1 - Math.floor(width / 2);
  const top = base - size - height + 2;
  pen.rect(left + 1, top, width - 2, height - 1, leaves);
  pen.rect(left, top + 1, width, height - 3, leaves);
  pen.rect(left + 2, top + height - 2, width - 4, 1, leavesDark);
}

/** A bare trunk with a few crooked branches. */
function deadTree(pen: Pen, x: number, base: number, height: number, bark: string, moss: string, seed: number): void {
  pen.rect(x, base - height, 2, height, bark);
  for (let branch = 0; branch < 4; branch += 1) {
    const y = base - height + 2 + branch * 3;
    const side = hashUnit(seed, branch) < 0.5 ? -1 : 1;
    const reach = 2 + Math.floor(hashUnit(seed, branch, 9) * 3);
    for (let step = 1; step <= reach; step += 1) {
      pen.set(x + (side < 0 ? -step : step + 1), y - Math.floor(step / 2), bark);
      if (step === reach) pen.set(x + (side < 0 ? -step : step + 1), y - Math.floor(step / 2) + 1, moss);
    }
  }
}

/** A building with lit windows, standing on `base`. */
function building(pen: Pen, x: number, base: number, width: number, height: number, wall: string, windows: readonly string[], seed: number): void {
  pen.rect(x, base - height + 1, width, height, wall);
  for (let y = base - height + 3; y < base - 1; y += 3) {
    for (let column = x + 1; column < x + width - 1; column += 2) {
      const roll = hashUnit(seed, column, y);
      if (roll < 0.22) pen.set(column, y, roll < 0.06 ? windows[1] : windows[0]);
    }
  }
}

/** A small castle keep: a wall, two towers and a gate. */
function keep(pen: Pen, x: number, base: number, wall: string, shade: string, roof: string, dark: string): void {
  pen.rect(x, base - 8, 12, 8, wall);
  pen.rect(x, base - 8, 12, 1, shade);
  pen.rect(x - 1, base - 12, 3, 12, wall);
  pen.rect(x + 10, base - 12, 3, 12, wall);
  pen.rect(x - 1, base - 13, 3, 1, roof);
  pen.rect(x + 10, base - 13, 3, 1, roof);
  pen.rect(x + 5, base - 3, 2, 3, dark);
  pen.rect(x + 2, base - 6, 1, 2, dark);
  pen.rect(x + 9, base - 6, 1, 2, dark);
}

/** The ground under the figures: a lit stretch, a darker front and a dark edge, with a lip to stand on. */
function ground(pen: Pen, layout: SceneLayout, colors: Ground): void {
  const { horizon, frontStand } = layout;
  pen.rect(0, horizon + 1, pen.width, frontStand - horizon, colors.back);
  pen.rect(0, frontStand + 1, pen.width, Math.max(0, pen.height - frontStand - 3), colors.front);
  pen.rect(0, pen.height - 2, pen.width, 2, colors.edge);
  pen.rect(0, frontStand, pen.width, 1, colors.lip);
}

/** Single cells scattered along one row. */
function scatter(pen: Pen, y: number, seed: number, chance: number, color: string, from = 0, to = pen.width): void {
  for (let x = from; x < to; x += 1) {
    if (hashUnit(seed, x, y) < chance) pen.set(x, y, color);
  }
}

/** Short dashes of color on the sea. */
function waves(pen: Pen, from: number, to: number, seed: number, color: string, chance: number): void {
  for (let y = from; y <= to; y += 1) {
    for (let x = 0; x < pen.width; x += 1) {
      if (hashUnit(seed, x, y) < chance) {
        const length = 2 + Math.floor(hashUnit(seed, y, x) * 2);
        pen.line(x, Math.min(pen.width - 1, x + length - 1), y, color);
        x += length;
      }
    }
  }
}

/** A few stars and the brighter ones among them. */
function stars(pen: Pen, below: number, seed: number, chance: number, inks: readonly string[]): void {
  for (let y = 0; y < below; y += 1) {
    for (let x = 0; x < pen.width; x += 1) {
      const roll = hashUnit(seed, x, y);
      if (roll < chance * 0.12) {
        pen.set(x, y, inks[0]);
        pen.set(x - 1, y, inks[1]);
        pen.set(x + 1, y, inks[1]);
        pen.set(x, y - 1, inks[1]);
        pen.set(x, y + 1, inks[1]);
      } else if (roll < chance) {
        pen.set(x, y, roll < chance * 0.4 ? inks[0] : inks[1]);
      }
    }
  }
}

const centerOf = (pen: Pen): number => Math.floor(pen.width / 2);

const VOID: SceneDefinition = {
  id: "void",
  label: "Blind Eternities",
  shade: "#030306",
  shadow: { body: "#05040a", rim: "#5d5774" },
  draw(pen, layout) {
    const { width, height } = pen;
    const { horizon } = layout;
    const center = centerOf(pen);
    sky(pen, ["#06060a", "#090811", "#0d0b16", "#131020"], horizon - 3);

    // A glow along the horizon, in three steps.
    pen.rect(0, horizon - 2, width, 1, "#1b1730");
    pen.rect(0, horizon - 1, width, 1, "#251f3e");
    pen.rect(0, horizon, width, 1, "#312a52");

    stars(pen, horizon - 4, 11, 0.028, ["#f4efdc", "#8f8aa0"]);

    // Wisps of ether: short lavender dashes that rise as they run.
    for (let y = 4; y < horizon - 5; y += 2) {
      for (let x = (y * 5) % 13; x < width; x += 13) {
        if (hashUnit(17, x, y) >= 0.15) continue;
        const length = 2 + Math.floor(hashUnit(19, x, y) * 3);
        for (let step = 0; step < length; step += 1) {
          pen.set(x + step + Math.floor(step / 2), y - Math.floor(step / 2), step === length - 1 ? "#6a618e" : "#948ab8");
        }
      }
    }

    // The floor: a pool of light under the figures, then a grid that recedes toward the horizon.
    pen.rect(0, horizon + 1, width, height - horizon - 1, "#0b0a12");
    const depth = Math.max(1, height - horizon - 2);
    for (const ring of [
      { color: "#14121e", half: 48 },
      { color: "#1b1827", half: 32 },
      { color: "#231f31", half: 19 },
    ]) {
      for (let y = horizon + 1; y < height; y += 1) {
        const reach = Math.round(ring.half * (0.25 + (0.75 * (y - horizon - 1)) / depth));
        pen.rect(center - reach, y, reach * 2, 1, ring.color);
      }
    }
    let gap = 2;
    for (let y = horizon + 1; y < height; y += gap) {
      pen.rect(0, y, width, 1, "#2a2640");
      gap += 1;
    }
    for (let line = -11; line <= 11; line += 1) {
      for (let y = horizon + 1; y < height; y += 1) {
        pen.set(Math.round(center + line * (2 + 10 * ((y - horizon - 1) / depth))), y, "#2a2640");
      }
    }
    pen.rect(0, height - 2, width, 2, "#050508");
  },
};

const PLAINS: SceneDefinition = {
  id: "plains",
  label: "Plains",
  shade: "#3f7d36",
  shadow: { body: "#14161a", rim: "#5c6a4a" },
  draw(pen, layout) {
    const { width } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    sky(pen, ["#5fb0e0", "#82c6e8", "#b3dff0", "#e2f1f2"], horizon);
    disc(pen, center + 38, 8, 3, "#fff4c8");
    disc(pen, center + 38, 8, 1, "#fffdf0");
    cloud(pen, center - 52, 5, 14, "#fbfbf4", "#d5e9f1");
    cloud(pen, center + 8, 3, 10, "#fbfbf4", "#d5e9f1");
    cloud(pen, center - 20, 12, 9, "#fbfbf4", "#d5e9f1");

    // Two ranges of low hills; the far one is paler.
    const random = makeRandom(seedHash("plains"));
    for (let x = -10; x < width + 10; ) {
      const w = 24 + Math.floor(random() * 14);
      const h = 4 + Math.floor(random() * 3);
      peak(pen, x, horizon, w, h, "#a9d78e", "#bde5a6");
      x += w - 6;
    }
    keep(pen, center + 44, horizon, "#f1ecd8", "#d9d3bd", "#6d82ad", "#8a8f9c");
    for (let x = -14; x < width + 10; ) {
      const w = 20 + Math.floor(random() * 12);
      const h = 3 + Math.floor(random() * 3);
      peak(pen, x, horizon + 1, w, h, "#7fc46a", "#93d47c");
      x += w - 5;
    }

    ground(pen, layout, { back: "#6db45a", front: "#4f9446", edge: "#3b7a38", lip: "#8ad06a" });
    for (let x = 1; x < width - 1; x += 2) {
      const roll = hashUnit(31, x);
      if (roll < 0.34) {
        pen.set(x, frontStand - 1, "#4f9446");
        pen.set(x + 1, frontStand - 1, "#3b7a38");
      }
      if (roll > 0.93) pen.set(x, frontStand - 2, roll > 0.965 ? "#fff4c8" : "#f2c14e");
      if (hashUnit(37, x) < 0.3) pen.set(x, frontStand + 2, "#3b7a38");
    }
  },
};

const ISLAND: SceneDefinition = {
  id: "island",
  label: "Island",
  shade: "#b9a978",
  shadow: { body: "#14161a", rim: "#8c8466" },
  draw(pen, layout) {
    const { width, height } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    const seaTop = horizon - 4;
    const shore = frontStand - 2;
    sky(pen, ["#4aaee2", "#6fc2ec", "#a3daf2", "#d2ecf6"], seaTop - 1);
    cloud(pen, center - 46, 4, 13, "#fbfbf4", "#cfe8f2");
    cloud(pen, center + 22, 9, 9, "#fbfbf4", "#cfe8f2");

    pen.rect(0, seaTop, width, shore - seaTop + 1, "#2f8fcb");
    pen.rect(0, seaTop, width, 1, "#7cc6ec");

    // A far islet with one palm.
    const islet = center - 52;
    pen.rect(islet, seaTop - 2, 11, 2, "#e2d3a4");
    pen.rect(islet + 2, seaTop - 3, 6, 1, "#3f8f5c");
    pen.rect(islet + 5, seaTop - 8, 1, 5, "#8a6a44");
    pen.line(islet + 3, islet + 7, seaTop - 8, "#2f7a4f");
    pen.set(islet + 2, seaTop - 7, "#2f7a4f");
    pen.set(islet + 8, seaTop - 7, "#2f7a4f");
    pen.set(islet + 1, seaTop - 6, "#2f7a4f");
    pen.set(islet + 9, seaTop - 6, "#2f7a4f");

    waves(pen, seaTop + 2, shore - 1, 41, "#8fd0f0", 0.09);
    waves(pen, shore - 5, shore, 43, "#ffffff", 0.05);

    // The beach: dry sand, then wet sand and foam at the front edge.
    pen.rect(0, shore + 1, width, height - shore - 3, "#efe4bd");
    pen.rect(0, height - 2, width, 2, "#dccf9f");
    pen.rect(0, frontStand, width, 1, "#f7efd3");
    scatter(pen, shore + 1, 47, 0.3, "#ffffff");
    scatter(pen, height - 1, 49, 0.12, "#ffffff");
    scatter(pen, height - 2, 53, 0.2, "#c9b98a");

    for (const side of [-1, 1]) {
      const x = center + side * 46 - 2;
      pen.rect(x, frontStand - 2, 5, 2, "#9a9484");
      pen.rect(x + 1, frontStand - 3, 3, 1, "#9a9484");
      pen.rect(x, frontStand - 1, 5, 1, "#6f6a5e");
    }
  },
};

const SWAMP: SceneDefinition = {
  id: "swamp",
  label: "Swamp",
  shade: "#17231a",
  shadow: { body: "#0b100c", rim: "#4a5c46" },
  draw(pen, layout) {
    const { width } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    sky(pen, ["#141f26", "#1a2a31", "#21353b", "#2a4347"], horizon);
    disc(pen, center + 30, 7, 3, "#d9e4d6");
    pen.rect(center + 27, 8, 7, 1, "#21353b");

    // Mist lying over the water.
    for (let y = horizon - 7; y < horizon; y += 2) {
      for (let x = 0; x < width; x += 1) {
        if (hashUnit(61, x, y) < 0.45) pen.line(x, Math.min(width - 1, x + 3), y, "#3d5c5b");
        x += 3;
      }
    }

    // Dead trees, kept clear of the figures.
    for (const [index, offset] of [-50, -34, 30, 48].entries()) {
      deadTree(pen, center + offset, horizon + 3, 12 + ((index * 3) % 5), "#241f1c", "#5c7f45", 60 + index);
    }

    // Still pools with what light they reflect.
    pen.rect(0, horizon + 4, width, 5, "#0f2324");
    waves(pen, horizon + 5, horizon + 7, 67, "#2f5a58", 0.1);

    ground(pen, layout, { back: "#2c4429", front: "#3a3326", edge: "#1f2a1c", lip: "#3f5c36" });
    for (let x = 0; x < width; x += 3) {
      if (hashUnit(71, x) < 0.3) pen.set(x, frontStand - 1, "#223a22");
      if (hashUnit(73, x) > 0.9) pen.set(x, frontStand + 2, "#2a251c");
    }
    scatter(pen, 16, 79, 0.01, "#f2c14e");
    scatter(pen, 24, 83, 0.012, "#f2c14e");
    scatter(pen, 31, 89, 0.01, "#f2c14e");
  },
};

const MOUNTAIN: SceneDefinition = {
  id: "mountain",
  label: "Mountain",
  shade: "#120d14",
  shadow: { body: "#0c0810", rim: "#5a4260" },
  draw(pen, layout) {
    const { width } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    sky(pen, ["#241640", "#4a2260", "#8a3363", "#c9504e", "#f08a4b"], horizon);

    // Far peaks; the sun sets in front of them, low on the left.
    const random = makeRandom(seedHash("mountain"));
    for (let x = -12; x < width + 12; ) {
      const w = 16 + Math.floor(random() * 12);
      const h = 8 + Math.floor(random() * 6);
      peak(pen, x, horizon + 1, w, h, "#3b2749", "#553562", 3);
      x += w - 7;
    }
    const sun = center - 36;
    disc(pen, sun, horizon - 5, 4, "#ffd98a");
    disc(pen, sun, horizon - 5, 2, "#fff1c4");

    // Nearer, darker peaks. They stay low around the sun so it can be seen.
    for (let x = -18; x < width + 12; ) {
      const w = 22 + Math.floor(random() * 14);
      const h = 11 + Math.floor(random() * 6);
      const besideSun = x < sun + 9 && x + w > sun - 9;
      peak(pen, x, horizon + 2, w, besideSun ? 5 : h, "#2a1c33", "#4a2b4a", 5);
      x += w - 9;
    }

    // A glow of lava down the slope on the left.
    const vent = center - 44;
    for (let step = 0; step < 9; step += 1) {
      const x = vent + Math.floor(step / 3);
      pen.set(x, horizon - 8 + step, "#f2a93b");
      if (step % 3 === 2) pen.set(x + 1, horizon - 8 + step, "#ff7566");
    }

    ground(pen, layout, { back: "#2b2129", front: "#221a21", edge: "#150f17", lip: "#3a2c38" });
    for (let x = 1; x < width - 2; x += 5) {
      if (hashUnit(97, x) < 0.4) {
        pen.rect(x, frontStand - 1, 3, 1, "#3f3140");
        pen.set(x + 1, frontStand - 2, "#3f3140");
        pen.set(x, frontStand - 1, "#2b2129");
      }
    }
    const pool = center + 42;
    pen.rect(pool, frontStand - 1, 6, 1, "#f2a93b");
    pen.rect(pool + 2, frontStand - 1, 2, 1, "#ff7566");
    pen.set(pool + 1, frontStand - 2, "#f2a93b");
  },
};

const FOREST: SceneDefinition = {
  id: "forest",
  label: "Forest",
  shade: "#18301c",
  shadow: { body: "#0d140d", rim: "#4e6a4c" },
  draw(pen, layout) {
    const { width, height } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    sky(pen, ["#8fd0b8", "#a9dcc6", "#c4e8d6", "#dcf1e4"], horizon);

    // The far canopy: rounded tops of leaves on the horizon.
    const random = makeRandom(seedHash("forest"));
    for (let x = -10; x < width + 10; ) {
      const w = 14 + Math.floor(random() * 8);
      const h = 5 + Math.floor(random() * 4);
      peak(pen, x, horizon + 1, w, h, "#3f8a58", "#4c9a64");
      x += w - 5;
    }

    // Midway trees with trunks, then two near trunks at the sides.
    for (let x = -6; x < width + 6; ) {
      const size = 5 + Math.floor(random() * 4);
      if (Math.abs(x - center) > 40) tree(pen, x, horizon + 5, size, "#2f7449", "#245c3a", "#5a4030");
      x += size + 7 + Math.floor(random() * 5);
    }
    for (const offset of [-58, -40, 40, 58]) {
      const x = center + offset;
      pen.rect(x, 0, 3, frontStand - 1, "#3d2a1e");
      pen.rect(x, 0, 1, frontStand - 1, "#2c1e15");
      pen.rect(x - 4, 0, 11, 4, "#1f5a38");
      pen.rect(x - 2, 4, 7, 2, "#1f5a38");
    }

    // Three shafts of pale light falling from the canopy.
    for (const [index, offset] of [-26, 6, 30].entries()) {
      for (let y = 6 + index * 2; y < frontStand - 1; y += 1) {
        const x = center + offset + Math.floor((y * 7) / frontStand);
        pen.rect(x, y, 2, 1, "#dff3d6");
      }
    }

    ground(pen, layout, { back: "#3a6238", front: "#2c4c2f", edge: "#1f3824", lip: "#4f8a48" });
    for (let x = 2; x < width - 3; x += 4) {
      if (hashUnit(107, x) < 0.3) {
        pen.set(x, frontStand - 1, "#5aa35c");
        pen.set(x + 1, frontStand - 2, "#5aa35c");
        pen.set(x + 2, frontStand - 1, "#5aa35c");
      }
      if (hashUnit(109, x) > 0.92) {
        pen.rect(x, frontStand - 2, 3, 1, "#d9534a");
        pen.set(x + 1, frontStand - 2, "#fff4d8");
        pen.set(x + 1, frontStand - 1, "#efe4d8");
      }
    }
    scatter(pen, height - 1, 113, 0.2, "#2c4c2f");
  },
};

const CITY: SceneDefinition = {
  id: "city",
  label: "City",
  shade: "#12131a",
  shadow: { body: "#08080f", rim: "#4a4c66" },
  draw(pen, layout) {
    const { width } = pen;
    const { horizon, frontStand } = layout;
    const center = centerOf(pen);
    sky(pen, ["#0c0f2e", "#12163f", "#1a1f55", "#2a3178"], horizon);
    stars(pen, horizon - 9, 127, 0.014, ["#f4efdc", "#8d93c4"]);
    disc(pen, center - 40, 7, 3, "#f4efdc");
    disc(pen, center - 41, 6, 1, "#e4e0cc");

    // A far skyline, a nearer one with lit windows, and one tall tower.
    const random = makeRandom(seedHash("city"));
    for (let x = -6; x < width + 6; ) {
      const w = 6 + Math.floor(random() * 9);
      const h = 6 + Math.floor(random() * 9);
      pen.rect(x, horizon - h + 1, w, h, "#1c2050");
      if (random() < 0.3) pen.rect(x + Math.floor(w / 2), horizon - h - 2, 1, 3, "#1c2050");
      x += w + 1;
    }
    for (let x = -10; x < width + 10; ) {
      const w = 7 + Math.floor(random() * 8);
      const h = 4 + Math.floor(random() * 8);
      building(pen, x, horizon + 2, w, h, "#0b0d26", ["#f2c14e", "#fff2c8"], 131);
      x += w + 2;
    }
    const tower = center + 50;
    pen.rect(tower, horizon - 20, 5, 22, "#0b0d26");
    pen.rect(tower + 2, horizon - 24, 1, 4, "#0b0d26");
    pen.rect(tower + 1, horizon - 19, 3, 1, "#f2c14e");
    pen.rect(tower + 1, horizon - 13, 1, 2, "#fff2c8");
    pen.rect(tower + 3, horizon - 9, 1, 2, "#fff2c8");
    pen.rect(tower + 1, horizon - 5, 1, 2, "#f2c14e");

    ground(pen, layout, { back: "#2e2f3d", front: "#262733", edge: "#1a1b25", lip: "#3b3c4c" });
    for (let x = 0; x < width; x += 4) pen.rect(x, frontStand + 1, 1, Math.max(0, pen.height - frontStand - 3), "#232430");
    for (const offset of [-38, 38]) {
      const x = center + offset;
      pen.rect(x, frontStand - 6, 1, 6, "#8f8a78");
      pen.rect(x - 1, frontStand - 7, 3, 1, "#fff2c8");
    }
  },
};

export const SCENES: readonly SceneDefinition[] = [VOID, PLAINS, ISLAND, SWAMP, MOUNTAIN, FOREST, CITY];

export const SCENES_BY_ID: ReadonlyMap<BannerScene, SceneDefinition> = new Map(SCENES.map((scene) => [scene.id, scene]));

/** The scene a banner falls back to: the land of the lead commander's first color, or the dark when there is none. */
const LAND_OF_COLOR: Readonly<Record<string, BannerScene>> = {
  W: "plains",
  U: "island",
  B: "swamp",
  R: "mountain",
  G: "forest",
};

export function sceneForLead(color: string | undefined): BannerScene {
  return (color && LAND_OF_COLOR[color]) || "void";
}

/** Draws a scene's environment, without figures, into a new pen. */
export function drawScene(scene: SceneDefinition, width: number, height: number): Pen {
  const pen = new Pen(width, height);
  scene.draw(pen, layoutFor(height));
  return pen;
}
