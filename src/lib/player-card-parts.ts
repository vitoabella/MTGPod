/**
 * The parts a player card is built from, as choices: which values each part
 * takes, what they are called, and how the randomizer rolls them.
 *
 * A part is one row of the tool on My profile. Adding a part to a card is a
 * matter of adding its values to the agreement and its row here.
 */
import {
  CARD_ARTS,
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  LIMITS,
  type CardArt,
  type CardBody,
  type CardHair,
  type CardSkin,
  type ManaColor,
  type PlayerCard,
} from "@shared/api";

import { SCENES_BY_ID } from "@/lib/banner/scenes";
import { bodyLabel, hairLabel, skinLabel } from "@/lib/pixel/avatar";

/** What the character is built from. The randomizer rolls these three. */
export type CharacterParts = Pick<PlayerCard, "body" | "hair" | "skin">;

/** Every body, with its name. */
export const BODY_CHOICES: readonly { value: CardBody; label: string }[] = CARD_BODIES.map((value) => ({
  value,
  label: bodyLabel(value),
}));

/** Every hair style, with its name. */
export const HAIR_CHOICES: readonly { value: CardHair; label: string }[] = CARD_HAIRS.map((value) => ({
  value,
  label: hairLabel(value),
}));

/** Every skin, with its name. */
export const SKIN_CHOICES: readonly { value: CardSkin; label: string }[] = CARD_SKINS.map((value) => ({
  value,
  label: skinLabel(value),
}));

/** Every place the art can be set in, with its name. */
export const ART_CHOICES: readonly { value: CardArt; label: string }[] = CARD_ARTS.map((value) => ({
  value,
  label: SCENES_BY_ID.get(value)?.label ?? value,
}));

/** Every mana color, in the order of a cost, with its name. */
export const CARD_COLOR_CHOICES: readonly { value: ManaColor; label: string }[] = [
  { value: "W", label: "White" },
  { value: "U", label: "Blue" },
  { value: "B", label: "Black" },
  { value: "R", label: "Red" },
  { value: "G", label: "Green" },
];

/** True when two cards print the same thing: the same parts, the same colors once each, and the same flavor text. */
export function sameCard(first: PlayerCard, second: PlayerCard): boolean {
  const colorsOf = (card: PlayerCard) => [...new Set(card.colors)].sort().join("");
  return (
    first.body === second.body &&
    first.hair === second.hair &&
    first.skin === second.skin &&
    first.art === second.art &&
    colorsOf(first) === colorsOf(second) &&
    (first.flavor ?? "").trim() === (second.flavor ?? "").trim()
  );
}

/** The character of a card: its body, hair and skin. */
export function characterOf(card: PlayerCard): CharacterParts {
  return { body: card.body, hair: card.hair, skin: card.skin };
}

function pick<T>(values: readonly T[], random: () => number): T {
  return values[Math.floor(random() * values.length)] ?? values[0]!;
}

/**
 * A roll of the character: a random body, hair and skin, each different from
 * the one it replaces so that every roll shows. Everything else on the card
 * (the art, the mana colors and the flavor text) is left as it is. `random`
 * is Math.random, or a stand-in for a test.
 */
export function randomCharacter(current: CharacterParts, random: () => number = Math.random): CharacterParts {
  const others = <T,>(values: readonly T[], avoid: T): T[] => values.filter((value) => value !== avoid);
  return {
    body: pick(others(CARD_BODIES, current.body), random),
    hair: pick(others(CARD_HAIRS, current.hair), random),
    skin: pick(others(CARD_SKINS, current.skin), random),
  };
}

/** The longest flavor text a card may print. */
export const FLAVOR_LIMIT = LIMITS.cardFlavor;
