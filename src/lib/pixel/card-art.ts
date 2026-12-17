/**
 * The art of a player card: the character standing in one of seven places.
 *
 * The places are the ones a pod's banner can be set in, drawn by the same
 * rules and from the same palette, but composed for a card's art box: a
 * window 44 cells wide and 32 tall, where the character is the main figure
 * and everything else stands beside it, never in front of it. The figure
 * takes the accent of the name the card belongs to.
 */

import type { CardArt, PodAccent } from "@shared/api";

import { questionMarkColors, shadowColors } from "@/lib/banner/characters";
import { Pen } from "@/lib/banner/pen";
import { hashUnit, makeRandom, seedHash } from "@/lib/banner/random";
import {
  building,
  cloud,
  deadTree,
  disc,
  ground,
  keep,
  peak,
  SCENES_BY_ID,
  scatter,
  sky,
  stars,
  tree,
  waves,
  type SceneLayout,
} from "@/lib/banner/scenes";
import { avatarColors, type AvatarParts } from "@/lib/pixel/avatar";
import { AVATAR_HEIGHT, AVATAR_WIDTH } from "@/lib/pixel/avatar";
import { PALETTE } from "@/lib/pixel/palette";
import type { ColorRows } from "@/lib/pixel/picture";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";

/** The cells a card's art box holds. */
export const CARD_ART_COLUMNS = 44;
export const CARD_ART_ROWS = 32;

/** Where the parts of a card's art sit, counted from its bottom edge. */
export function cardArtLayout(rows: number = CARD_ART_ROWS): SceneLayout {
  const frontStand = rows - 3;
  return { horizon: Math.max(10, frontStand - 12), frontStand, backStand: frontStand - 4 };
}

/** The column the character stands on: the middle of the art. */
export function cardFigureLeft(width: number = CARD_ART_COLUMNS): number {
  return Math.floor(width / 2) - Math.floor(AVATAR_WIDTH / 2);
}

/** The row the character's top cell stands on: its boots rest on the lip of the ground. */
export function cardFigureTop(layout: SceneLayout): number {
  return layout.frontStand - AVATAR_HEIGHT;
}

type Painters = Record<CardArt, (pen: Pen, layout: SceneLayout) => void>;

const PAINTERS: Painters = {
  void(pen, layout) {
    // The one place that needs no recomposing: it is drawn from the center outward.
    SCENES_BY_ID.get("void")?.draw(pen, layout);
  },

  plains(pen, layout) {
    const { width, horizon, frontStand } = { width: pen.width, ...layout };
    sky(pen, [PALETTE.manaU, PALETTE.skyBlue, PALETTE.skyLight, PALETTE.skyPale], horizon);
    // The sun sits beside the character, on the left, with two clouds on the right.
    disc(pen, 9, 6, 3, PALETTE.glow);
    disc(pen, 9, 6, 1, PALETTE.white);
    cloud(pen, 27, 3, 11, PALETTE.cream, PALETTE.skyPale);
    cloud(pen, 3, 11, 8, PALETTE.cream, PALETTE.skyPale);

    const random = makeRandom(seedHash("card-plains"));
    for (let x = -8; x < width + 8; ) {
      const w = 16 + Math.floor(random() * 10);
      const h = 3 + Math.floor(random() * 3);
      peak(pen, x, horizon, w, h, PALETTE.sage, PALETTE.leafLight);
      x += w - 5;
    }
    keep(pen, 30, horizon, PALETTE.manaW, PALETTE.metal, PALETTE.lavenderDark, PALETTE.metalDark);
    for (let x = -10; x < width + 10; ) {
      const w = 16 + Math.floor(random() * 10);
      const h = 3 + Math.floor(random() * 2);
      peak(pen, x, horizon + 1, w, h, PALETTE.leaf, PALETTE.mint);
      x += w - 4;
    }

    ground(pen, layout, { back: PALETTE.leaf, front: PALETTE.manaG, edge: PALETTE.leafDark, lip: PALETTE.mint });
    for (let x = 1; x < width - 1; x += 2) {
      const roll = hashUnit(31, x);
      if (roll < 0.34) {
        pen.set(x, frontStand - 1, PALETTE.manaG);
        pen.set(x + 1, frontStand - 1, PALETTE.leafDark);
      }
      if (roll > 0.93) pen.set(x, frontStand - 2, roll > 0.965 ? PALETTE.glow : PALETTE.gold);
      if (hashUnit(37, x) < 0.3) pen.set(x, frontStand + 2, PALETTE.leafDark);
    }
  },

  island(pen, layout) {
    const { width, height, horizon, frontStand } = { width: pen.width, height: pen.height, ...layout };
    const seaTop = horizon - 4;
    const shore = frontStand - 2;
    sky(pen, [PALETTE.manaU, PALETTE.skyBlue, PALETTE.skyLight, PALETTE.skyPale], seaTop - 1);
    cloud(pen, 26, 3, 11, PALETTE.cream, PALETTE.skyPale);
    cloud(pen, 3, 8, 8, PALETTE.cream, PALETTE.skyPale);

    pen.rect(0, seaTop, width, shore - seaTop + 1, PALETTE.sea);
    pen.rect(0, seaTop, width, 1, PALETTE.skyBlue);

    // A far islet with one palm, on the left.
    const islet = 4;
    pen.rect(islet, seaTop - 2, 11, 2, PALETTE.manaW);
    pen.rect(islet + 2, seaTop - 3, 6, 1, PALETTE.greenDark);
    pen.rect(islet + 6, seaTop - 8, 1, 5, PALETTE.bronze);
    const crownX = islet + 6;
    const crownY = seaTop - 8;
    pen.set(crownX - 3, crownY, PALETTE.leafDark);
    pen.set(crownX + 1, crownY, PALETTE.leafDark);
    pen.set(crownX - 4, crownY + 1, PALETTE.leafDark);
    pen.set(crownX + 2, crownY + 1, PALETTE.leafDark);

    waves(pen, seaTop + 2, shore - 1, 41, PALETTE.skyLight, 0.09);
    waves(pen, shore - 5, shore, 43, PALETTE.white, 0.05);

    // The beach: dry sand, then wet sand and foam at the front edge.
    pen.rect(0, shore + 1, width, height - shore - 3, PALETTE.manaW);
    pen.rect(0, height - 2, width, 2, PALETTE.soft);
    pen.rect(0, frontStand, width, 1, PALETTE.cream);
    scatter(pen, shore + 1, 47, 0.3, PALETTE.white);
    scatter(pen, height - 1, 49, 0.12, PALETTE.white);
    scatter(pen, height - 2, 53, 0.2, PALETTE.faint);

    for (const x of [4, 35]) {
      pen.rect(x, frontStand - 2, 5, 2, PALETTE.metalDark);
      pen.rect(x + 1, frontStand - 3, 3, 1, PALETTE.metalDark);
      pen.rect(x, frontStand - 1, 5, 1, PALETTE.stone);
    }
  },

  swamp(pen, layout) {
    const { width, horizon, frontStand } = { width: pen.width, ...layout };
    sky(pen, [PALETTE.black, PALETTE.cell, PALETTE.teal, PALETTE.mist], horizon);
    // A pale moon on the right, with a band of cloud across it.
    disc(pen, 33, 6, 3, PALETTE.pale);
    pen.rect(30, 7, 7, 1, PALETTE.teal);

    // Mist lying over the water.
    for (let y = horizon - 7; y < horizon; y += 2) {
      for (let x = 0; x < width; x += 1) {
        if (hashUnit(61, x, y) < 0.45) pen.line(x, Math.min(width - 1, x + 3), y, PALETTE.mist);
        x += 3;
      }
    }

    // Dead trees, kept clear of the character.
    for (const [index, x] of [3, 10, 34, 41].entries()) {
      deadTree(pen, x, horizon + 3, 12 + ((index * 3) % 5), PALETTE.black, PALETTE.moss, 60 + index);
    }

    // Still pools with what light they reflect.
    pen.rect(0, horizon + 4, width, 5, PALETTE.panel);
    waves(pen, horizon + 5, horizon + 7, 67, PALETTE.teal, 0.1);

    ground(pen, layout, { back: PALETTE.leafDeep, front: PALETTE.umber, edge: PALETTE.black, lip: PALETTE.moss });
    for (let x = 0; x < width; x += 3) {
      if (hashUnit(71, x) < 0.3) pen.set(x, frontStand - 1, PALETTE.leafDeep);
      if (hashUnit(73, x) > 0.9) pen.set(x, frontStand + 2, PALETTE.black);
    }
    scatter(pen, 14, 79, 0.012, PALETTE.gold);
    scatter(pen, 21, 83, 0.014, PALETTE.gold);
    scatter(pen, 27, 89, 0.012, PALETTE.gold);
  },

  mountain(pen, layout) {
    const { width, horizon, frontStand } = { width: pen.width, ...layout };
    sky(pen, [PALETTE.violet, PALETTE.plum, PALETTE.magenta, PALETTE.sunset, PALETTE.ember], horizon);

    // Far peaks; the sun sets in front of them, low on the left.
    const random = makeRandom(seedHash("card-mountain"));
    for (let x = -12; x < width + 12; ) {
      const w = 14 + Math.floor(random() * 10);
      const h = 7 + Math.floor(random() * 5);
      peak(pen, x, horizon + 1, w, h, PALETTE.dusk, PALETTE.plum, 3);
      x += w - 6;
    }
    const sun = 9;
    disc(pen, sun, horizon - 4, 4, PALETTE.sun);
    disc(pen, sun, horizon - 4, 2, PALETTE.glow);

    // Nearer, darker peaks. They stay low around the sun so it can be seen.
    for (let x = -14; x < width + 12; ) {
      const w = 18 + Math.floor(random() * 10);
      const h = 9 + Math.floor(random() * 5);
      const besideSun = x < sun + 8 && x + w > sun - 8;
      peak(pen, x, horizon + 2, w, besideSun ? 4 : h, PALETTE.duskDeep, PALETTE.dusk, 5);
      x += w - 7;
    }

    // A glow of lava down the slope on the right.
    const vent = 36;
    for (let step = 0; step < 9; step += 1) {
      const x = vent + Math.floor(step / 3);
      pen.set(x, horizon - 8 + step, PALETTE.amber);
      if (step % 3 === 2) pen.set(x + 1, horizon - 8 + step, PALETTE.flame);
    }

    ground(pen, layout, { back: PALETTE.duskDeep, front: PALETTE.black, edge: PALETTE.ink, lip: PALETTE.dusk });
    for (let x = 1; x < width - 2; x += 5) {
      if (hashUnit(97, x) < 0.4) {
        pen.rect(x, frontStand - 1, 3, 1, PALETTE.dusk);
        pen.set(x + 1, frontStand - 2, PALETTE.dusk);
        pen.set(x, frontStand - 1, PALETTE.duskDeep);
      }
    }
    const pool = 33;
    pen.rect(pool, frontStand - 1, 6, 1, PALETTE.amber);
    pen.rect(pool + 2, frontStand - 1, 2, 1, PALETTE.flame);
    pen.set(pool + 1, frontStand - 2, PALETTE.amber);
  },

  forest(pen, layout) {
    const { width, height, horizon, frontStand } = { width: pen.width, height: pen.height, ...layout };
    const center = Math.floor(width / 2);
    sky(pen, [PALETTE.skyLight, PALETTE.skyPale, PALETTE.skyPale, PALETTE.cream], horizon);

    // The far canopy: rounded tops of leaves on the horizon.
    const random = makeRandom(seedHash("card-forest"));
    for (let x = -8; x < width + 8; ) {
      const w = 12 + Math.floor(random() * 6);
      const h = 4 + Math.floor(random() * 3);
      peak(pen, x, horizon + 1, w, h, PALETTE.greenDark, PALETTE.manaG);
      x += w - 4;
    }

    // Midway trees with trunks, then two near trunks at the sides.
    for (let x = -6; x < width + 6; ) {
      const size = 4 + Math.floor(random() * 3);
      if (Math.abs(x - center) > 11) tree(pen, x, horizon + 5, size, PALETTE.leafDark, PALETTE.leafDark, PALETTE.hair);
      x += size + 6 + Math.floor(random() * 4);
    }
    for (const x of [3, 38]) {
      pen.rect(x, 0, 3, frontStand - 1, PALETTE.umber);
      pen.rect(x, 0, 1, frontStand - 1, PALETTE.black);
      pen.rect(x - 2, 0, 7, 4, PALETTE.leafDeep);
      pen.rect(x - 1, 4, 5, 2, PALETTE.leafDeep);
    }

    // Two shafts of pale light falling from the canopy.
    for (const [index, offset] of [-9, 9].entries()) {
      for (let y = 6 + index * 2; y < frontStand - 1; y += 1) {
        const x = center + offset + Math.floor((y * 5) / frontStand);
        pen.rect(x, y, 2, 1, PALETTE.manaW);
      }
    }

    ground(pen, layout, { back: PALETTE.leafDark, front: PALETTE.leafDeep, edge: PALETTE.leafDeep, lip: PALETTE.manaG });
    for (let x = 2; x < width - 3; x += 4) {
      if (hashUnit(107, x) < 0.3) {
        pen.set(x, frontStand - 1, PALETTE.leaf);
        pen.set(x + 1, frontStand - 2, PALETTE.leaf);
        pen.set(x + 2, frontStand - 1, PALETTE.leaf);
      }
      if (hashUnit(109, x) > 0.92) {
        pen.rect(x, frontStand - 2, 3, 1, PALETTE.sunset);
        pen.set(x + 1, frontStand - 2, PALETTE.glow);
        pen.set(x + 1, frontStand - 1, PALETTE.pale);
      }
    }
    scatter(pen, height - 1, 113, 0.2, PALETTE.leafDeep);
  },

  city(pen, layout) {
    const { width, horizon, frontStand } = { width: pen.width, ...layout };
    sky(pen, [PALETTE.navy, PALETTE.navy, PALETTE.midnight, PALETTE.dusk], horizon);
    stars(pen, horizon - 9, 127, 0.014, [PALETTE.cream, PALETTE.wisp]);
    // The moon on the right, and one tall tower on the left.
    disc(pen, 34, 6, 3, PALETTE.cream);
    disc(pen, 33, 5, 1, PALETTE.pale);

    const random = makeRandom(seedHash("card-city"));
    for (let x = -6; x < width + 6; ) {
      const w = 6 + Math.floor(random() * 9);
      const h = 6 + Math.floor(random() * 9);
      pen.rect(x, horizon - h + 1, w, h, PALETTE.midnight);
      if (random() < 0.3) pen.rect(x + Math.floor(w / 2), horizon - h - 2, 1, 3, PALETTE.midnight);
      x += w + 1;
    }
    for (let x = -10; x < width + 10; ) {
      const w = 7 + Math.floor(random() * 8);
      const h = 4 + Math.floor(random() * 8);
      building(pen, x, horizon + 2, w, h, PALETTE.navy, [PALETTE.gold, PALETTE.glow], 131);
      x += w + 2;
    }
    const tower = 4;
    pen.rect(tower, 3, 5, horizon - 1, PALETTE.navy);
    pen.rect(tower + 2, 1, 1, 2, PALETTE.navy);
    pen.rect(tower + 1, 4, 3, 1, PALETTE.gold);
    pen.rect(tower + 1, 8, 1, 2, PALETTE.glow);
    pen.rect(tower + 3, 11, 1, 2, PALETTE.glow);
    pen.rect(tower + 1, 14, 1, 2, PALETTE.gold);

    ground(pen, layout, { back: PALETTE.cell, front: PALETTE.black, edge: PALETTE.ink, lip: PALETTE.dusk });
    for (let x = 0; x < width; x += 4) pen.rect(x, frontStand + 1, 1, Math.max(0, pen.height - frontStand - 3), PALETTE.cell);
    for (const x of [8, 35]) {
      pen.rect(x, frontStand - 6, 1, 6, PALETTE.metalDark);
      pen.rect(x - 1, frontStand - 7, 3, 1, PALETTE.glow);
    }
  },
};

/** The scene a card's art is set in, for its label and the shadow under the character. */
export function cardArtScene(art: CardArt) {
  return SCENES_BY_ID.get(art) ?? SCENES_BY_ID.get("void")!;
}

/** Draws a card's art box: the place alone. */
export function drawCardArt(art: CardArt, width = CARD_ART_COLUMNS, height = CARD_ART_ROWS): Pen {
  const pen = new Pen(width, height);
  PAINTERS[art](pen, cardArtLayout(height));
  return pen;
}

/**
 * Draws a card's art with its character standing in the middle of it, on the
 * lip of the ground. The cloth takes the accent of the name the card is for.
 */
export function cardArtColors(art: CardArt, avatar: AvatarParts, accent: PodAccent): ColorRows {
  const pen = drawCardArt(art);
  const layout = cardArtLayout(pen.height);
  const scene = cardArtScene(art);
  const left = cardFigureLeft(pen.width);
  const top = cardFigureTop(layout);
  // The flat shadow under the character's feet.
  pen.rect(left + 3, layout.frontStand, 10, 1, scene.shade);
  pen.paint(left, top, avatarColors(avatar, accent));
  return rowsOf(pen);
}

/**
 * The art of a name still to be claimed: the blank slate in the Blind
 * Eternities, a still shadow with a question mark where its face would be,
 * asking in the accent of the name.
 */
export function unclaimedCardArtColors(accent: PodAccent): ColorRows {
  const pen = drawCardArt("void");
  const layout = cardArtLayout(pen.height);
  const scene = cardArtScene("void");
  const left = cardFigureLeft(pen.width);
  const top = cardFigureTop(layout);
  pen.rect(left + 3, layout.frontStand, 10, 1, scene.shade);
  pen.paint(left, top, shadowColors(scene.shadow.body, scene.shadow.rim));
  pen.paint(left + 5, top, questionMarkColors(ACCENT_APPEARANCE[accent].color, PALETTE.ink));
  return rowsOf(pen);
}

/** What a pen holds, as rows of colors. */
export function rowsOf(pen: Pen): ColorRows {
  return Array.from({ length: pen.height }, (_, y) => Array.from({ length: pen.width }, (_, x) => pen.get(x, y)));
}
