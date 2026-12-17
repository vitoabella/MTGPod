import { describe, expect, it } from "vitest";

import {
  BANNER_CHARACTERS,
  BANNER_SCENES,
  LIMITS,
  type BannerCharacter,
  type BannerScene,
} from "@shared/api";

import {
  bannerColumns,
  BANNER_MARGIN,
  BANNER_MIN_COLUMNS,
  BANNER_ROWS,
  drawPodBanner,
  figureStep,
  podBannerColumns,
  podBannerLabel,
  rowColumns,
  type BannerFigure,
} from "./banner-scene";
import {
  CHARACTERS,
  CHARACTERS_BY_ID,
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  characterColors,
  characterInks,
  clothFor,
  gridProblem,
  paintedCells,
  QUESTION_MARK,
  questionMarkColors,
  shadowColors,
} from "./characters";
import { Pen } from "./pen";
import { layoutFor, SCENES, SCENES_BY_ID } from "./scenes";

function figure(name: string, character: BannerCharacter | null = "planeswalker"): BannerFigure {
  return { name, character, accent: "gold" };
}

/** A roster of `count` names that alternates between characters and names still to be claimed. */
function roster(count: number): BannerFigure[] {
  return Array.from({ length: count }, (_, index) =>
    figure(`Player ${index + 1}`, index % 2 === 0 ? (BANNER_CHARACTERS[index % BANNER_CHARACTERS.length] ?? null) : null),
  );
}

/** Shapes painted back into one cell per place, for comparing two drawings. */
function raster(shapes: ReturnType<Pen["shapes"]>, width: number, height: number): string[] {
  const cells = new Array<string>(width * height).fill("");
  for (const { color, rects } of shapes) {
    for (const rect of rects) {
      for (let y = rect.y; y < rect.y + rect.h; y += 1) {
        for (let x = rect.x; x < rect.x + rect.w; x += 1) cells[y * width + x] = color;
      }
    }
  }
  return cells;
}

/** Where a figure's painted cells reach, in the picture. */
function bounds(layer: { shapes: ReturnType<Pen["shapes"]>; x: number; y: number }) {
  const rects = layer.shapes.flatMap((shape) => shape.rects);
  return {
    left: layer.x + Math.min(...rects.map((rect) => rect.x)),
    right: layer.x + Math.max(...rects.map((rect) => rect.x + rect.w)),
    top: layer.y + Math.min(...rects.map((rect) => rect.y)),
    bottom: layer.y + Math.max(...rects.map((rect) => rect.y + rect.h)),
  };
}

describe("the pen", () => {
  it("merges neighbors of one color into a single run", () => {
    const pen = new Pen(4, 2);
    pen.rect(0, 0, 3, 1, "#fff");
    pen.set(3, 0, "#000");
    pen.set(0, 1, "#000");
    expect(pen.shapes()).toEqual([
      { color: "#fff", rects: [{ x: 0, y: 0, w: 3, h: 1 }] },
      { color: "#000", rects: [{ x: 3, y: 0, w: 1, h: 1 }, { x: 0, y: 1, w: 1, h: 1 }] },
    ]);
  });

  it("ignores cells outside the canvas and leaves empty colors alone", () => {
    const pen = new Pen(2, 2);
    pen.set(-1, 0, "#fff");
    pen.set(2, 0, "#fff");
    pen.rect(0, 0, 10, 10, "#abc");
    expect(pen.count()).toBe(4);
    pen.paint(0, 0, [["", ""], ["", ""]]);
    expect(pen.count()).toBe(4);
  });
});

describe("the roster", () => {
  it("holds the characters the agreement names, in its order, each on a sound grid", () => {
    expect(CHARACTERS.map((character) => character.id)).toEqual([...BANNER_CHARACTERS]);
    for (const character of CHARACTERS) {
      expect(gridProblem(character.grid), character.id).toBeNull();
      expect(character.label.length).toBeGreaterThan(0);
      expect(paintedCells(characterColors(character, "gold")), character.id).toBeGreaterThan(80);
    }
  });

  it("gives every character its own drawing", () => {
    const drawings = CHARACTERS.map((character) => character.grid.map((row) => row.join("")).join("/"));
    expect(new Set(drawings).size).toBe(CHARACTERS.length);
  });

  it("clothes each character in the accent, and keeps the rest of its inks", () => {
    for (const character of CHARACTERS) {
      const gold = characterColors(character, "gold").flat();
      const blue = characterColors(character, "blue").flat();
      if (character.grid.some((row) => row.includes("c"))) {
        expect(gold, character.id).toContain(clothFor("gold").cloth);
        expect(blue, character.id).toContain(clothFor("blue").cloth);
        expect(blue, character.id).not.toContain(clothFor("gold").cloth);
      }
      // The skin does not follow the accent.
      expect(characterInks(character, "gold").s).toBe(characterInks(character, "blue").s);
    }
    // The goblin paints its skin green, whatever the accent.
    expect(characterInks(CHARACTERS_BY_ID.get("goblin")!, "red").s).not.toBe(characterInks(CHARACTERS_BY_ID.get("knight")!, "red").s);
  });
});

describe("the shadow", () => {
  it("is a figure with a rim, on the character's grid", () => {
    const colors = shadowColors("#111", "#222");
    expect(colors).toHaveLength(CHARACTER_HEIGHT);
    expect(colors.every((row) => row.length === CHARACTER_WIDTH)).toBe(true);
    expect(colors.flat()).toContain("#111");
    expect(colors.flat()).toContain("#222");
  });

  it("floats a question mark in an outline, so it reads on any sky", () => {
    const mark = questionMarkColors("#f00", "#00f");
    expect(mark).toHaveLength(QUESTION_MARK.length + 2);
    expect(mark.every((row) => row.length === QUESTION_MARK[0].length + 2)).toBe(true);
    for (const [y, row] of mark.entries()) {
      for (const [x, color] of row.entries()) {
        if (color !== "#f00") continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          expect(["#f00", "#00f"]).toContain(mark[y + dy]?.[x + dx]);
        }
      }
    }
  });
});

describe("the scenes", () => {
  it("draws every scene the agreement names, and fills the whole canvas", () => {
    expect(SCENES.map((scene) => scene.id)).toEqual([...BANNER_SCENES]);
    for (const scene of SCENES) {
      const pen = new Pen(120, BANNER_ROWS);
      scene.draw(pen, layoutFor(BANNER_ROWS));
      expect(pen.count(), scene.id).toBe(120 * BANNER_ROWS);
      expect(scene.label.length).toBeGreaterThan(0);
    }
  });

  it("draws a scene the same way every time", () => {
    const draw = (id: string) => {
      const pen = new Pen(100, BANNER_ROWS);
      SCENES_BY_ID.get(id as never)!.draw(pen, layoutFor(BANNER_ROWS));
      return raster(pen.shapes(), 100, BANNER_ROWS);
    };
    for (const scene of SCENES) expect(draw(scene.id), scene.id).toEqual(draw(scene.id));
  });

  it("keeps what stands beside the figures at the same distance from the center, in a wider banner", () => {
    const sunOffset = (width: number) => {
      const pen = new Pen(width, BANNER_ROWS);
      SCENES_BY_ID.get("plains")!.draw(pen, layoutFor(BANNER_ROWS));
      const cells = raster(pen.shapes(), width, BANNER_ROWS);
      return (cells.indexOf("#fffdf0") % width) - Math.floor(width / 2);
    };
    expect(sunOffset(100)).toBe(sunOffset(140));
  });
});

describe("a pod's banner", () => {
  const figures = [figure("Alex", "vampire"), figure("Sam", "goblin"), figure("Jordan", null), figure("Priya", "wizard")];

  it("stands everyone side by side, in roster order, each whole and inside the picture", () => {
    const drawing = drawPodBanner({ scene: "plains", figures, width: 120 });
    expect(drawing.width).toBe(120);
    expect(drawing.height).toBe(BANNER_ROWS);

    // Three characters, then the shadow and its question mark, then the last character.
    expect(drawing.layers).toHaveLength(5);
    const standing = drawing.layers.filter((layer) => layer.y === layoutFor(BANNER_ROWS).frontStand - CHARACTER_HEIGHT);
    expect(standing.map((layer) => layer.x)).toEqual([...standing.map((layer) => layer.x)].sort((a, b) => a - b));
    expect(new Set(standing.map((layer) => layer.x)).size).toBe(4);

    for (const layer of drawing.layers) {
      const { left, right, top, bottom } = bounds(layer);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(120);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(bottom).toBeLessThanOrEqual(BANNER_ROWS);
    }
  });

  it("centers the row, however wide the banner is", () => {
    for (const width of [podBannerColumns(4), 100, 140]) {
      const drawing = drawPodBanner({ scene: "plains", figures, width });
      const left = Math.min(...drawing.layers.map((layer) => bounds(layer).left));
      const right = Math.max(...drawing.layers.map((layer) => bounds(layer).right));
      expect(Math.abs(left - (width - right)), `width ${width}`).toBeLessThanOrEqual(2);
    }
  });

  it("keeps a full roster whole and inside a banner only as wide as the roster needs", () => {
    for (let count = 0; count <= LIMITS.playersPerPod; count += 1) {
      const width = podBannerColumns(count);
      const drawing = drawPodBanner({ scene: "city", figures: roster(count), width });
      expect(drawing.width, `${count} figures`).toBe(width);

      for (const layer of drawing.layers) {
        const { left, right, top, bottom } = bounds(layer);
        expect(left, `${count} figures`).toBeGreaterThanOrEqual(0);
        expect(right, `${count} figures`).toBeLessThanOrEqual(width);
        expect(top, `${count} figures`).toBeGreaterThanOrEqual(0);
        expect(bottom, `${count} figures`).toBeLessThanOrEqual(BANNER_ROWS);
      }
    }
  });

  it("never stands two neighbors so close that one hides the other's face", () => {
    // The faces of the characters span the middle columns of each 16-wide figure.
    for (let count = 1; count <= LIMITS.playersPerPod; count += 1) {
      expect(figureStep(count), `${count} figures`).toBeGreaterThanOrEqual(CHARACTER_WIDTH - 2);
    }
    expect(rowColumns(LIMITS.playersPerPod)).toBeLessThanOrEqual(10 * BANNER_ROWS);
  });

  it("draws a banner wider than its box rather than cutting off a figure", () => {
    const drawing = drawPodBanner({ scene: "plains", figures, width: 20 });
    expect(drawing.width).toBe(rowColumns(figures.length));
    for (const layer of drawing.layers) {
      expect(bounds(layer).right).toBeLessThanOrEqual(drawing.width);
    }
  });

  it("draws an empty roster as the scene alone", () => {
    const drawing = drawPodBanner({ scene: "forest", figures: [], width: 100 });
    expect(drawing.layers).toEqual([]);
    expect(drawing.background.length).toBeGreaterThan(0);
  });

  it("clothes each character in its own accent, and marks each shadow in its accent", () => {
    const drawing = drawPodBanner({
      scene: "void",
      figures: [figure("Alex"), { name: "Sam", character: null, accent: "blue" }],
      width: 100,
    });
    const [alex, , samMark] = drawing.layers;
    expect(alex?.shapes.map((shape) => shape.color)).toContain(clothFor("gold").cloth);
    // The question mark takes the accent's color.
    expect(samMark?.shapes.map((shape) => shape.color)).toContain("#6ab7ff");
  });

  it("lets characters idle, but keeps each shadow still under a floating question mark", () => {
    const drawing = drawPodBanner({ scene: "plains", figures, width: 120 });
    const [alex, sam, shadow, mark] = drawing.layers;
    expect(alex?.bob).toBe(true);
    expect(alex?.blink).toBeDefined();
    expect(sam?.bob).toBe(true);
    expect(shadow?.bob).toBe(false);
    expect(shadow?.blink).toBeUndefined();
    expect(mark?.bob).toBe(true);
    // The question mark floats above the shadow's head.
    expect(bounds(mark!).bottom).toBeLessThanOrEqual(shadow!.y);
    // Each figure starts its idle at its own moment.
    expect(alex?.delay).not.toBe(sam?.delay);
  });

  it("floats every question mark above its shadow's head and inside the picture, even in a full roster", () => {
    const figures = roster(LIMITS.playersPerPod);
    const drawing = drawPodBanner({ scene: "swamp", figures, width: podBannerColumns(figures.length) });
    const shadows = drawing.layers.filter((layer) => !layer.bob);
    const marks = drawing.layers.filter((layer) => layer.bob && layer.shapes.length <= 2);
    expect(shadows.length).toBeGreaterThan(0);
    expect(marks).toHaveLength(shadows.length);
    for (const mark of marks) {
      expect(bounds(mark).top).toBeGreaterThanOrEqual(0);
      expect(bounds(mark).bottom).toBeLessThanOrEqual(layoutFor(BANNER_ROWS).frontStand - CHARACTER_HEIGHT);
    }
  });

  it("draws the same banner the same way every time", () => {
    const draw = () => JSON.stringify(drawPodBanner({ scene: "mountain", figures, width: 120 }));
    expect(draw()).toBe(draw());
  });
});

describe("how wide a banner is", () => {
  it("stands a small pod with air between its figures, and a large one shoulder to shoulder", () => {
    expect(figureStep(1)).toBe(CHARACTER_WIDTH + 2);
    expect(figureStep(4)).toBe(CHARACTER_WIDTH + 2);
    expect(figureStep(5)).toBe(CHARACTER_WIDTH);
    expect(figureStep(8)).toBe(CHARACTER_WIDTH);
    expect(figureStep(9)).toBe(CHARACTER_WIDTH - 2);
    expect(figureStep(LIMITS.playersPerPod)).toBe(CHARACTER_WIDTH - 2);
  });

  it("needs only as many columns as its row takes, and never fewer than the narrowest banner", () => {
    expect(rowColumns(0)).toBe(0);
    expect(rowColumns(1)).toBe(2 * BANNER_MARGIN + CHARACTER_WIDTH);
    expect(rowColumns(4)).toBe(2 * BANNER_MARGIN + CHARACTER_WIDTH + 3 * (CHARACTER_WIDTH + 2));
    expect(podBannerColumns(0)).toBe(BANNER_MIN_COLUMNS);
    expect(podBannerColumns(4)).toBe(BANNER_MIN_COLUMNS);
    expect(podBannerColumns(16)).toBe(2 * BANNER_MARGIN + CHARACTER_WIDTH + 15 * (CHARACTER_WIDTH - 2));
  });

  it("is as wide as its shape, or as its figures need, whichever is wider", () => {
    expect(bannerColumns(3)).toBe(120);
    expect(bannerColumns(4)).toBe(160);
    expect(bannerColumns(9 / 2)).toBe(180);
    // A full roster needs more than any shape gives.
    expect(bannerColumns(4, LIMITS.playersPerPod)).toBe(podBannerColumns(LIMITS.playersPerPod));
    // Eight figures fit a laptop's cover but not a phone's.
    expect(bannerColumns(4, 8)).toBe(160);
    expect(bannerColumns(5 / 2, 8)).toBe(podBannerColumns(8));
  });
});

describe("what a banner says about itself", () => {
  it("names the pod, the scene and everyone who stands there as a character", () => {
    expect(podBannerLabel("Thursday Night Pod", "swamp", [figure("Alex", "vampire"), figure("Priya", "elf")],)).toBe(
      "Thursday Night Pod in the Swamp: Alex as a Vampire and Priya as an Elf",
    );
    expect(podBannerLabel("Tuesday Pod", "void", [figure("Sam", "goblin")])).toBe(
      "Tuesday Pod in the Blind Eternities: Sam as a Goblin",
    );
  });

  it("counts the names still to be claimed instead of naming them", () => {
    expect(
      podBannerLabel("Thursday Night Pod", "city", [
        figure("Alex", "vampire"),
        figure("Jordan", null),
        figure("Sam", "goblin"),
        figure("Taylor", null),
        figure("Casey", null),
      ]),
    ).toBe("Thursday Night Pod in the City: Alex as a Vampire, Sam as a Goblin and 3 names still to be claimed");
    expect(podBannerLabel("Thursday Night Pod", "city", [figure("Jordan", null)])).toBe(
      "Thursday Night Pod in the City: one name still to be claimed",
    );
  });

  it("says when nobody stands there", () => {
    expect(podBannerLabel("Empty Pod", "plains" as BannerScene, [])).toBe("Empty Pod in the Plains: nobody");
  });
});
