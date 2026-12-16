import { describe, expect, it } from "vitest";

import { BANNER_CHARACTERS, BANNER_SCENES, EMPTY_BANNER, type CommanderCard } from "@shared/api";

import {
  bannerColumns,
  bannerFigures,
  bannerLabel,
  BANNER_COMMANDERS,
  BANNER_MIN_COLUMNS,
  BANNER_ROWS,
  COMMANDER_SLOTS,
  drawBanner,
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
import { layoutFor, SCENES, SCENES_BY_ID, sceneForLead } from "./scenes";

function card(id: string, colorIdentity: CommanderCard["colorIdentity"]): CommanderCard {
  return { id, name: id, colorIdentity, manaCost: null, typeLine: null, imageUrl: null, scryfallUri: null, artist: null, setCode: null, setName: null };
}

const KRENKO = card("krenko", ["R"]);
const ATRAXA = card("atraxa", ["W", "U", "B", "G"]);
const EDGAR = card("edgar", ["W", "B", "R"]);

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

describe("the pen", () => {
  it("meres neighbors of one color into a single run", () => {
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

describe("the blank slate", () => {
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

  it("keeps the figures beside the center of a banner, however wide it is", () => {
    for (const width of [BANNER_MIN_COLUMNS, 100, 140]) {
      const drawing = drawBanner({ scene: "plains", accent: "gold", character: "planeswalker", commanders: [KRENKO], width });
      const center = Math.floor(width / 2);
      const player = drawing.layers.find((figure) => figure.bob && figure.delay === 0);
      expect(player, `width ${width}`).toBeDefined();
      // The player's 16-cell box is centered on the banner.
      expect(player?.x).toBe(center - CHARACTER_WIDTH / 2);
      expect(player?.y).toBe(layoutFor(BANNER_ROWS).frontStand - CHARACTER_HEIGHT);
    }
  });

  it("follows the lead commander's first color, and stays dark without one", () => {
    expect(sceneForLead("W")).toBe("plains");
    expect(sceneForLead("U")).toBe("island");
    expect(sceneForLead("B")).toBe("swamp");
    expect(sceneForLead("R")).toBe("mountain");
    expect(sceneForLead("G")).toBe("forest");
    expect(sceneForLead(undefined)).toBe("void");
  });
});

describe("the banner", () => {
  const options = { scene: "plains" as const, accent: "gold" as const, character: "planeswalker" as const, commanders: [KRENKO, ATRAXA, EDGAR] };

  it("stages the player and up to three commanders, each whole and inside the picture", () => {
    const drawing = drawBanner({ ...options, width: 120 });
    expect(drawing.width).toBe(120);
    expect(drawing.height).toBe(BANNER_ROWS);
    // Two commanders behind, the player, one commander in front.
    expect(drawing.layers).toHaveLength(4);
    for (const figure of drawing.layers) {
      const width = Math.max(...figure.shapes.flatMap((shape) => shape.rects.map((rect) => rect.x + rect.w)));
      const height = Math.max(...figure.shapes.flatMap((shape) => shape.rects.map((rect) => rect.y + rect.h)));
      expect(figure.x).toBeGreaterThanOrEqual(0);
      expect(figure.x + width).toBeLessThanOrEqual(120);
      expect(figure.y).toBeGreaterThanOrEqual(0);
      expect(figure.y + height).toBeLessThanOrEqual(BANNER_ROWS);
    }
  });

  it("holds three commanders at the most, in the slots nearest the player", () => {
    const drawing = drawBanner({ ...options, commanders: [KRENKO, ATRAXA, EDGAR, card("fourth", []), card("fifth", [])], width: 120 });
    expect(BANNER_COMMANDERS).toBe(3);
    expect(COMMANDER_SLOTS).toHaveLength(3);
    expect(drawing.layers).toHaveLength(4);
  });

  it("keeps the whole party on a phone-width banner", () => {
    const drawing = drawBanner({ ...options, width: bannerColumns(358, 160) });
    const rightmost = Math.max(
      ...drawing.layers.flatMap((figure) => figure.shapes.flatMap((shape) => shape.rects.map((rect) => figure.x + rect.x + rect.w))),
    );
    expect(rightmost).toBeLessThanOrEqual(drawing.width);
  });

  it("lets a character idle, but keeps the blank slate still under a floating question mark", () => {
    const dressed = drawBanner({ ...options, width: 120 });
    expect(dressed.layers.every((figure) => figure.bob)).toBe(true);
    expect(dressed.layers.some((figure) => figure.blink)).toBe(true);

    const blank = drawBanner({ ...options, character: null, commanders: [], width: 120 });
    expect(blank.layers).toHaveLength(2);
    const [shadow, mark] = blank.layers;
    expect(shadow.bob).toBe(false);
    expect(shadow.blink).toBeUndefined();
    expect(mark.bob).toBe(true);
    // The question mark floats above the shadow's head.
    expect(mark.y + mark.shapes.reduce((bottom, shape) => Math.max(bottom, ...shape.rects.map((rect) => rect.y + rect.h)), 0)).toBeLessThanOrEqual(shadow.y);
  });

  it("draws the same banner the same way every time", () => {
    const draw = () => JSON.stringify(drawBanner({ ...options, width: 120 }));
    expect(draw()).toBe(draw());
  });
});

describe("what a banner shows", () => {
  it("stands a chosen scene and chosen commanders", () => {
    const figures = bannerFigures({ scene: "city", character: "knight", commanders: [EDGAR, KRENKO] }, [ATRAXA]);
    expect(figures).toEqual({ scene: "city", character: "knight", commanders: [EDGAR, KRENKO] });
  });

  it("follows the lead commander and the most-played commanders until the player chooses", () => {
    const figures = bannerFigures(EMPTY_BANNER, [ATRAXA, KRENKO, EDGAR, card("fourth", [])]);
    expect(figures.scene).toBe("plains");
    expect(figures.commanders.map((commander) => commander.id)).toEqual(["atraxa", "krenko", "edgar"]);
  });

  it("stays dark with nothing to lead it", () => {
    expect(bannerFigures(EMPTY_BANNER, [])).toEqual({ scene: "void", character: null, commanders: [] });
  });
});

describe("what a banner says about itself", () => {
  it("names the player, the character, the scene and the commanders", () => {
    expect(bannerLabel({ scene: "swamp", character: "vampire", commanders: [EDGAR, KRENKO] }, "Alex")).toBe(
      "Alex as a Vampire in the Swamp, with edgar and krenko",
    );
    expect(bannerLabel({ scene: "forest", character: "elf", commanders: [] }, "Sam")).toBe("Sam as an Elf in the Forest");
    expect(bannerLabel({ scene: "void", character: null, commanders: [ATRAXA] }, "Jordan")).toBe(
      "Jordan as a blank slate in the Blind Eternities, with atraxa",
    );
  });
});

describe("the width of a banner", () => {
  it("keeps its cells square in a box of any shape, and never grows narrower than the party", () => {
    expect(bannerColumns(840, 280)).toBe(120);
    expect(bannerColumns(360, 160)).toBe(90);
    expect(bannerColumns(10, 180)).toBe(BANNER_MIN_COLUMNS);
  });

  it("falls back to the narrowest banner before it has a box", () => {
    expect(bannerColumns(0, 0)).toBe(BANNER_MIN_COLUMNS);
  });
});
