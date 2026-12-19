import { describe, expect, it } from "vitest";

import { BANNER_SCENES, DEFAULT_PLAYER_CARD, LIMITS, type BannerScene } from "@shared/api";

import {
  BANNER_MARGIN,
  BANNER_MIN_COLUMNS,
  BANNER_ROWS,
  coverScale,
  drawPodBanner,
  figureStep,
  podBannerColumns,
  podBannerLabel,
  rowColumns,
  type BannerFigure,
} from "./banner-scene";
import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  clothFor,
  QUESTION_MARK,
  questionMarkColors,
  shadowColors,
} from "./characters";
import type { AvatarParts } from "@/lib/pixel/avatar";
import { Pen } from "./pen";
import { layoutFor, SCENES, SCENES_BY_ID } from "./scenes";

/** The parts of the default card's character. */
const DEFAULT_PARTS: AvatarParts = {
  body: DEFAULT_PLAYER_CARD.body,
  hair: DEFAULT_PLAYER_CARD.hair,
  skin: DEFAULT_PLAYER_CARD.skin,
};

function figure(name: string, avatar: AvatarParts | null = DEFAULT_PARTS, accent: BannerFigure["accent"] = "gold"): BannerFigure {
  return { name, avatar, accent };
}

/** A roster of `count` names that alternates between characters and names still to be claimed. */
function roster(count: number): BannerFigure[] {
  const bodies: AvatarParts["body"][] = ["slim", "sturdy", "broad", "short"];
  return Array.from({ length: count }, (_, index) =>
    figure(`Player ${index + 1}`, index % 2 === 0 ? { ...DEFAULT_PARTS, body: bodies[index % bodies.length]! } : null),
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
          expect(["#f00", "#00f"]).toContain(mark[y + dy!]?.[x + dx!]);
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
  const figures = [
    figure("Alex", { body: "slim", hair: "long", skin: "pale" }),
    figure("Sam", { body: "short", hair: "spiky", skin: "green" }),
    figure("Jordan", null),
    figure("Priya", { body: "sturdy", hair: "bun", skin: "brown" }),
  ];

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
      figures: [figure("Alex"), figure("Sam", null, "blue")],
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

  it("blinks only the eyes, whatever ink a character's skin gives them", () => {
    // A brown skin has white eyes, where every other skin has dark ones.
    const dark = drawPodBanner({ scene: "plains", figures: [figure("Alex")], width: 100 }).layers[0];
    const pale = drawPodBanner({
      scene: "plains",
      figures: [figure("Maya", { body: "sturdy", hair: "short", skin: "brown" })],
      width: 100,
    }).layers[0];
    expect(dark?.blink?.map((shape) => shape.color)).toEqual(["#0b0a10"]);
    expect(pale?.blink?.map((shape) => shape.color)).toEqual(["#fffdf0"]);
    // Only the two eyes blink. The outline shares the dark eyes' ink, and it stays put.
    const cells = (shapes: ReturnType<Pen["shapes"]> | undefined) =>
      (shapes ?? []).reduce((sum, shape) => sum + shape.rects.reduce((count, rect) => count + rect.w * rect.h, 0), 0);
    expect(cells(dark?.blink)).toBe(2);
    expect(cells(pale?.blink)).toBe(2);
    expect(dark?.shapes.map((shape) => shape.color)).toContain("#0b0a10");
    // A figure turned to face its neighbor blinks the eyes at their new place.
    const turned = drawPodBanner({
      scene: "plains",
      figures: [figure("Alex"), figure("Sam")],
      facing: true,
      width: 100,
    }).layers[0];
    const turnedEyes = turned?.blink?.flatMap((shape) => shape.rects) ?? [];
    expect(turnedEyes).toHaveLength(2);
    // Both eyes are on one row, the row of the head they belong to.
    expect(new Set(turnedEyes.map((rect) => rect.y)).size).toBe(1);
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

  it("takes a whole pixel that brings it closest to its shape, and a smaller one for a full roster", () => {
    // A laptop's cover: four times as wide as it is tall. At 1152px an 8px cell
    // gives 144 columns, 3.6 times as wide; a 6px cell would give 4.8.
    expect(coverScale(1152, podBannerColumns(6), 4)).toBe(8);
    // A narrower laptop keeps the shape with a smaller pixel.
    expect(coverScale(976, podBannerColumns(6), 4)).toBe(6);
    expect(coverScale(640, podBannerColumns(6), 4)).toBe(4);
    // A phone aims at five halves, and takes a smaller pixel when the roster needs the columns.
    expect(coverScale(358, podBannerColumns(4), 5 / 2)).toBe(4);
    expect(coverScale(358, podBannerColumns(6), 5 / 2)).toBe(3);
    // A full roster of sixteen needs 230 columns: no wider pixel fits a laptop's cover.
    expect(coverScale(1152, podBannerColumns(LIMITS.playersPerPod), 4)).toBe(5);
    // A box too narrow for any pixel gets the smallest one, and the banner is drawn wider than the box.
    expect(coverScale(100, podBannerColumns(16), 4)).toBe(2);
  });

  it("never picks a fraction of a pixel", () => {
    for (const width of [320, 375, 390, 640, 768, 1024, 1152, 1440, 1920]) {
      for (let count = 0; count <= LIMITS.playersPerPod; count += 1) {
        const scale = coverScale(width, podBannerColumns(count), width >= 640 ? 4 : 5 / 2);
        expect(Number.isInteger(scale), `${width}px, ${count} figures`).toBe(true);
      }
    }
  });
});

describe("what a banner says about itself", () => {
  it("names the pod, the scene and everyone who stands there as a character", () => {
    expect(podBannerLabel("Thursday Night Pod", "swamp", [figure("Alex"), figure("Priya")])).toBe(
      "Thursday Night Pod in the Swamp: Alex and Priya as their own characters",
    );
    expect(podBannerLabel("Tuesday Pod", "void", [figure("Sam")])).toBe(
      "Tuesday Pod in the Blind Eternities: Sam as their own character",
    );
  });

  it("counts the names still to be claimed instead of naming them", () => {
    expect(
      podBannerLabel("Thursday Night Pod", "city", [
        figure("Alex"),
        figure("Jordan", null),
        figure("Sam"),
        figure("Taylor", null),
        figure("Casey", null),
      ]),
    ).toBe("Thursday Night Pod in the City: Alex and Sam as their own characters and 3 names still to be claimed");
    expect(podBannerLabel("Thursday Night Pod", "city", [figure("Jordan", null)])).toBe(
      "Thursday Night Pod in the City: one name still to be claimed",
    );
  });

  it("says when nobody stands there", () => {
    expect(podBannerLabel("Empty Pod", "plains" as BannerScene, [])).toBe("Empty Pod in the Plains: nobody");
  });
});
