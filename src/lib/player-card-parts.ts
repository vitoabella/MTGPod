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
import { NO_SITE_SWITCHES, siteOptionsOf, type SiteOptions } from "@shared/site";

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
 * The choices a picker shows: those the site offers, and the one already
 * chosen even when it is no longer offered, so an account can still see
 * what its card has.
 */
function shown<T extends { value: string }>(choices: readonly T[], offered: readonly string[], current: string): T[] {
  const list = choices.filter((choice) => offered.includes(choice.value));
  if (!list.some((choice) => choice.value === current)) {
    const kept = choices.find((choice) => choice.value === current);
    if (kept) list.push(kept);
  }
  return list;
}

/** The bodies a picker shows for this card. */
export function bodyChoices(options: SiteOptions, current: CardBody): readonly { value: CardBody; label: string }[] {
  return shown(BODY_CHOICES, options.bodies, current);
}

/** The hair styles a picker shows for this card. */
export function hairChoices(options: SiteOptions, current: CardHair): readonly { value: CardHair; label: string }[] {
  return shown(HAIR_CHOICES, options.hairs, current);
}

/** The skins a picker shows for this card. */
export function skinChoices(options: SiteOptions, current: CardSkin): readonly { value: CardSkin; label: string }[] {
  return shown(SKIN_CHOICES, options.skins, current);
}

/** The places a picker shows for this card's art. */
export function artChoices(options: SiteOptions, current: CardArt): readonly { value: CardArt; label: string }[] {
  return shown(ART_CHOICES, options.places, current);
}

/** The bodies, hair styles and skins a roll may land on: those the site offers. */
function rollable<T extends string>(all: readonly T[], offered: readonly string[]): T[] {
  return all.filter((choice) => offered.includes(choice));
}

/**
 * A roll of the character: a random body, hair and skin, each different from
 * the one it replaces so that every roll shows, and each one the site
 * offers. Everything else on the card (the art, the mana colors and the
 * flavor text) is left as it is. `random` is Math.random, or a stand-in for
 * a test.
 */
export function randomCharacter(
  current: CharacterParts,
  options: SiteOptions = siteOptionsOf(NO_SITE_SWITCHES),
  random: () => number = Math.random,
): CharacterParts {
  const others = <T,>(values: readonly T[], avoid: T): T[] => values.filter((value) => value !== avoid);
  return {
    body: pick(others(rollable(CARD_BODIES, options.bodies), current.body), random),
    hair: pick(others(rollable(CARD_HAIRS, options.hairs), current.hair), random),
    skin: pick(others(rollable(CARD_SKINS, options.skins), current.skin), random),
  };
}

/** The longest flavor text a card may print. */
export const FLAVOR_LIMIT = LIMITS.cardFlavor;
