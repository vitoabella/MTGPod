/**
 * What stands in a banner, and where.
 *
 * A banner is 40 cells tall and as wide as its box. The scene fills it; the
 * player's figure stands front and center on the lip of the ground; up to
 * three commanders stand a little further back on either side, each a step
 * further out. Figures are kept apart from the scene so each can idle on its
 * own, and the scene shows through wherever a figure has no cell.
 */

import type { BannerCharacter, BannerScene, CommanderCard, PodAccent } from "@shared/api";

import { ACCENT_APPEARANCE } from "@/lib/pod-skin";
import { SPRITE_GRID, spriteForCard, type SpriteCard } from "@/lib/sprites/commander-sprite";

import {
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  CHARACTERS_BY_ID,
  characterColors,
  characterInks,
  questionMarkColors,
  shadowColors,
} from "./characters";
import { Pen, type PixelShapes } from "./pen";
import { layoutFor, SCENES_BY_ID, sceneForLead } from "./scenes";

/** The height of every banner, in cells. The width follows the box. */
export const BANNER_ROWS = 40;

/** The narrowest banner that still holds the player and three commanders. */
export const BANNER_MIN_COLUMNS = 76;

/** Where a chosen commander stands: its offset from the player's left edge, and how far back it stands. */
export const COMMANDER_SLOTS: readonly { dx: number; back: boolean }[] = [
  { dx: -13, back: true },
  { dx: 13, back: true },
  { dx: -27, back: false },
];

/** The most commanders a banner stages. */
export const BANNER_COMMANDERS = COMMANDER_SLOTS.length;

/** One figure that stands in the scene, apart from it. */
export type FigureLayer = {
  /** The figure's cells, in its own 16-wide box. */
  shapes: PixelShapes;
  /** The eyes, which blink on their own; absent for a figure without eyes. */
  blink?: PixelShapes;
  /** Where the figure's top-left cell stands in the scene. */
  x: number;
  y: number;
  /** True for a figure that idles with a bob; the blank slate stands still. */
  bob: boolean;
  /** How far into its idle the figure already is, in seconds. */
  delay: number;
};

export type BannerDrawing = {
  width: number;
  height: number;
  /** The scene and the shadows under the figures. */
  background: PixelShapes;
  /** The figures, from the one furthest back to the one in front. */
  layers: FigureLayer[];
};

export type BannerFigures = {
  scene: BannerScene;
  character: BannerCharacter | null;
  /** The showcase commanders, or the most-played ones standing in for them. */
  commanders: readonly CommanderCard[];
};

/** A pen holding colored rows; an empty color leaves the cell open. */
function penOf(colors: readonly (readonly string[])[]): Pen {
  const pen = new Pen(colors[0]?.length ?? 0, colors.length);
  pen.paint(0, 0, colors);
  return pen;
}

/** A character split into what stays still between blinks and the eyes that blink. */
function characterLayers(colors: readonly (readonly string[])[], eyeInk: string): { body: Pen; eyes: Pen } {
  const body = penOf(colors);
  const eyes = new Pen(body.width, body.height);
  for (let y = 0; y < body.height; y += 1) {
    for (let x = 0; x < body.width; x += 1) {
      if (body.get(x, y) === eyeInk) {
        eyes.set(x, y, eyeInk);
        body.clear(x, y);
      }
    }
  }
  return { body, eyes };
}

/** A commander's creature, split the same way. */
function commanderLayers(card: SpriteCard): { body: Pen; eyes: Pen } {
  const spec = spriteForCard(card);
  const body = new Pen(SPRITE_GRID, SPRITE_GRID);
  const eyes = new Pen(SPRITE_GRID, SPRITE_GRID);
  for (const cell of spec.cells) {
    (cell.tint === "eye" ? eyes : body).set(cell.x, cell.y, spec.palette[cell.tint]);
  }
  return { body, eyes };
}

/** A flat shadow on the row a figure stands on, a little narrower than the figure. */
function standShadow(pen: Pen, x: number, stand: number, shade: string): void {
  pen.rect(x + 3, stand, 10, 1, shade);
}

function layer(body: Pen, eyes: Pen | null, x: number, y: number, bob: boolean, delay: number): FigureLayer {
  const blink = eyes ? eyes.shapes() : [];
  return { shapes: body.shapes(), blink: blink.length > 0 ? blink : undefined, x, y, bob, delay };
}

/**
 * Draws a banner. `scene` is already settled: a chosen scene, or the one the
 * lead commander's colors call for. The commanders are in standing order.
 */
export function drawBanner(options: {
  scene: BannerScene;
  accent: PodAccent;
  character: BannerCharacter | null;
  commanders: readonly SpriteCard[];
  width: number;
  height?: number;
}): BannerDrawing {
  const { scene: sceneId, accent, character, commanders } = options;
  const height = options.height ?? BANNER_ROWS;
  const scene = SCENES_BY_ID.get(sceneId);
  if (!scene) throw new Error(`Unknown banner scene: ${sceneId}`);

  const layout = layoutFor(height);
  const background = new Pen(options.width, height);
  scene.draw(background, layout);

  const center = Math.floor(options.width / 2);
  const playerX = center - CHARACTER_WIDTH / 2;
  const playerY = layout.frontStand - CHARACTER_HEIGHT;
  standShadow(background, playerX, layout.frontStand, scene.shade);

  const placed = commanders.slice(0, BANNER_COMMANDERS).map((card, index) => {
    const slot = COMMANDER_SLOTS[index];
    const stand = slot.back ? layout.backStand : layout.frontStand;
    const x = playerX + slot.dx;
    standShadow(background, x, stand, scene.shade);
    return { card, x, y: stand - SPRITE_GRID, back: slot.back, delay: -(0.45 + index * 0.6) };
  });

  const layers: FigureLayer[] = [];
  for (const figure of placed.filter((entry) => entry.back)) {
    const { body, eyes } = commanderLayers(figure.card);
    layers.push(layer(body, eyes, figure.x, figure.y, true, figure.delay));
  }

  if (character) {
    const definition = CHARACTERS_BY_ID.get(character);
    if (definition) {
      const eye = characterInks(definition, accent).e ?? "#1b1620";
      const { body, eyes } = characterLayers(characterColors(definition, accent), eye);
      layers.push(layer(body, eyes, playerX, playerY, true, 0));
    }
  } else {
    // The blank slate: a still shadow, with a question mark floating above it in the player's accent.
    const shadow = penOf(shadowColors(scene.shadow.body, scene.shadow.rim));
    layers.push(layer(shadow, null, playerX, playerY, false, 0));
    const mark = penOf(questionMarkColors(ACCENT_APPEARANCE[accent].color, MARK_OUTLINE));
    layers.push({
      shapes: mark.shapes(),
      x: center - Math.floor(mark.width / 2),
      y: playerY - mark.height - 1,
      bob: true,
      delay: -0.9,
    });
  }

  for (const figure of placed.filter((entry) => !entry.back)) {
    const { body, eyes } = commanderLayers(figure.card);
    layers.push(layer(body, eyes, figure.x, figure.y, true, figure.delay));
  }

  return { width: options.width, height, background: background.shapes(), layers };
}

/** The question mark's outline, the same ink as every figure's outline. */
const MARK_OUTLINE = "#0b0a10";

/**
 * Settles what a banner shows. A chosen scene stands; without one the scene
 * follows the first color of the lead commander, or stays dark with no lead.
 * Chosen commanders stand; without them the most-played ones do.
 */
export function bannerFigures(
  banner: { scene: BannerScene | null; character: BannerCharacter | null; commanders: readonly CommanderCard[] },
  mostPlayed: readonly CommanderCard[],
): BannerFigures {
  const chosen = banner.commanders.length > 0;
  const commanders = chosen ? banner.commanders : mostPlayed.slice(0, BANNER_COMMANDERS);
  return {
    scene: banner.scene ?? sceneForLead(commanders[0]?.colorIdentity[0]),
    character: banner.character,
    commanders,
  };
}

/** "a" or "an", chosen for the word that follows. */
function articleFor(word: string): string {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

/**
 * What a banner says about itself, for anyone who hears the page rather than
 * sees it: who the player is, where they stand and who stands beside them.
 */
export function bannerLabel(
  figures: { scene: BannerScene; character: BannerCharacter | null; commanders: readonly CommanderCard[] },
  name: string,
): string {
  const scene = SCENES_BY_ID.get(figures.scene);
  const character = figures.character ? CHARACTERS_BY_ID.get(figures.character) : null;
  const who = character
    ? `${name} as ${articleFor(character.label)} ${character.label}`
    : `${name} as a blank slate`;
  const where = scene ? ` in the ${scene.label}` : "";
  const names = figures.commanders.map((card) => card.name);
  const company =
    names.length === 0
      ? ""
      : names.length === 1
        ? `, with ${names[0]}`
        : `, with ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${who}${where}${company}`;
}

/** How many columns a banner of a given box should be drawn with, so its cells stay square. */
export function bannerColumns(width: number, height: number): number {
  if (width <= 0 || height <= 0) return BANNER_MIN_COLUMNS;
  return Math.max(BANNER_MIN_COLUMNS, Math.round((width / height) * BANNER_ROWS));
}
