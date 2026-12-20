/**
 * The one place the pod screen asks what to draw for a player.
 *
 * A player's portrait and standing figure are drawn from the player card of
 * the account that claimed their name, with the same parts the banner draws.
 * A name nobody has claimed has no card and stands as the blank slate: the
 * shadow with a question mark in the accent. Keeping the question here means
 * a change to how an account's card is stored is a change in one file.
 */

import type { PlayerSummary, PodAccent } from "@shared/api";

import { SHADOW_GRID, shadowColors } from "@/lib/banner/characters";
import { avatarColors, avatarPortraitColors, type AvatarParts } from "@/lib/pixel/avatar";
import { PALETTE } from "@/lib/pixel/palette";
import type { ColorRows } from "@/lib/pixel/picture";
import { ACCENT_APPEARANCE } from "@/lib/pod-skin";

/** The card a player's portrait and standing figure are drawn from, or null for the blank slate. */
export function playerCard(player: Pick<PlayerSummary, "card">) {
  return player.card ?? null;
}

/** The three parts a player's character is built from, or null for the blank slate. */
export function playerParts(player: Pick<PlayerSummary, "card">): AvatarParts | null {
  const card = player.card;
  return card ? { body: card.body, hair: card.hair, skin: card.skin } : null;
}

/** What names a player's picture in a cache: the parts and the accent, or the blank slate in an accent; and whether a crown is worn. */
export function playerPictureKey(player: Pick<PlayerSummary, "card">, accent: PodAccent, crowned = false): string {
  const card = player.card;
  const base = card ? `${card.body}:${card.hair}:${card.skin}:${accent}` : `blank:${accent}`;
  return crowned ? `${base}:crowned` : base;
}

/** The question mark of the blank slate, as the cells it fills: [column, row], counted in its own box. */
const QUESTION_CELLS: readonly (readonly [number, number])[] = [
  [1, 0], [2, 0], [3, 0],
  [0, 1], [4, 1],
  [4, 2],
  [3, 3],
  [2, 4],
  [2, 5],
  [2, 6],
];

/** The shadow's body and the rim that outlines it, on the cabinet's dark. */
const SHADOW_INKS = { body: PALETTE.ink, rim: PALETTE.ether };

/** The blank slate's figure: the shadow, with its question mark floating above it in the accent. */
export function blankFigureRows(accent: PodAccent): ColorRows {
  const ink = ACCENT_APPEARANCE[accent].color;
  const mark: string[][] = Array.from({ length: 7 }, () => Array<string>(16).fill(""));
  const left = 6;
  for (const [x, y] of QUESTION_CELLS) mark[y]![left + x] = ink;
  return [...mark, ...shadowColors(SHADOW_INKS.body, SHADOW_INKS.rim)];
}

/** The blank slate's portrait: the shadow's head and shoulders, with the question mark where a face would be. */
export function blankPortraitRows(accent: PodAccent): ColorRows {
  const ink = ACCENT_APPEARANCE[accent].color;
  const rows: string[][] = SHADOW_GRID.slice(0, 16).map((row) =>
    row.map((mark) => (mark === "b" ? PALETTE.ink : mark === "r" || mark === "o" ? PALETTE.ether : "")),
  );
  for (const [x, y] of QUESTION_CELLS) rows[2 + y]![5 + x] = ink;
  // The shoulders close on an outline, as a portrait's do.
  rows[15] = rows[15]!.map((_, x) => (x === 0 || x === 15 ? "" : PALETTE.ether));
  return rows;
}

/** A player's standing figure: their character in the accent's cloth, or the blank slate. */
export function playerFigureRows(player: Pick<PlayerSummary, "card">, accent: PodAccent): ColorRows {
  const parts = playerParts(player);
  return parts ? avatarColors(parts, accent) : blankFigureRows(accent);
}

/**
 * The crown a winner wears, as four rows of marks laid over the top of a
 * portrait, where the hair begins: three points of gold `a` two cells tall, a
 * band set with two lit jewels `w`, and a dark step `d` along its lower edge.
 */
const CROWN_ROWS: readonly string[] = [
  "...aa..aa..aa...",
  "...aa..aa..aa...",
  "...aawwaawwaa...",
  "...dddddddddd...",
];

const CROWN_INKS: Readonly<Record<string, string>> = {
  a: PALETTE.gold,
  w: PALETTE.glow,
  d: PALETTE.goldDark,
};

/** A portrait with the crown laid over its top rows. The cells under the crown are replaced, as a hat replaces the hair it sits on. */
function withCrown(rows: ColorRows): ColorRows {
  return rows.map((row, y) => {
    const crown = CROWN_ROWS[y];
    if (!crown) return row;
    return row.map((color, x) => {
      const mark = crown[x];
      return mark === "." ? color : (CROWN_INKS[mark] ?? color);
    });
  });
}

/**
 * A player's portrait: their character from the shoulders up, or the blank
 * slate. With `crowned`, the winner's crown sits on their head.
 */
export function playerPortraitRows(
  player: Pick<PlayerSummary, "card">,
  accent: PodAccent,
  options: { crowned?: boolean } = {},
): ColorRows {
  const parts = playerParts(player);
  const rows = parts ? avatarPortraitColors(parts, accent) : blankPortraitRows(accent);
  return options.crowned ? withCrown(rows) : rows;
}
