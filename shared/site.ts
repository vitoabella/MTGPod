/**
 * The choices pods and accounts make, as the site's administrator offers or
 * withdraws them. A choice is switched off for the whole site or offered to
 * everyone; nothing is added here, since every choice is part of the app.
 *
 * A pod or an account keeps a choice that is switched off. The choice only
 * leaves the pickers, so nobody can choose it anew, and a trophy that is
 * switched off is no longer awarded while the ones already earned stay.
 *
 * The names of the choices stay with the pickers that show them.
 */
import {
  BANNER_SCENES,
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  DEFAULT_BANNER_SCENE,
  DEFAULT_PLAYER_CARD,
  DEFAULT_POD_SKIN,
  POD_ACCENTS,
  POD_PATTERNS,
  type BannerScene,
  type CardBody,
  type CardHair,
  type CardSkin,
  type PodAccent,
  type PodPattern,
} from "./api";
import { BUILT_TROPHIES, type TrophyDefinition } from "./trophies";

/**
 * The choices that are switched off for the whole site, by list. An empty
 * list offers every choice of that kind.
 */
export type SiteSwitches = {
  accents: PodAccent[];
  patterns: PodPattern[];
  /** The places, which serve both a pod's banner and a card's art. */
  places: BannerScene[];
  bodies: CardBody[];
  hairs: CardHair[];
  skins: CardSkin[];
  /** The ids of the trophies that are no longer awarded. */
  trophies: string[];
};

/** What pods and accounts may choose: every choice less the switched-off ones. */
export type SiteOptions = {
  accents: PodAccent[];
  patterns: PodPattern[];
  places: BannerScene[];
  bodies: CardBody[];
  hairs: CardHair[];
  skins: CardSkin[];
  /** The ids of the trophies that are awarded. */
  trophies: string[];
};

export const NO_SITE_SWITCHES: SiteSwitches = {
  accents: [],
  patterns: [],
  places: [],
  bodies: [],
  hairs: [],
  skins: [],
  trophies: [],
};

/** One list of choices, as the Admin page shows it. */
export type SiteChoiceList = {
  key: "accents" | "patterns" | "places" | "bodies" | "hairs" | "skins";
  /** What the list is called, in the plural: "Color schemes". */
  label: string;
  /** The same name in the singular, for a sentence about one choice. */
  singular: string;
  /** One line that says where the choices are made. */
  where: string;
  /** Every choice of the list. */
  choices: readonly string[];
  /** The choice a new pod or the default card starts with, which stays offered. */
  defaultChoice: string;
  /** That choice's name, for the sentence that refuses switching it off. */
  defaultName: string;
};

/** The six lists of choices, in the order the Admin page shows them. */
export const SITE_CHOICE_LISTS: readonly SiteChoiceList[] = [
  {
    key: "accents",
    label: "Color schemes",
    singular: "color scheme",
    where: "A pod's page, a player's name and the clothes of a card's character.",
    choices: POD_ACCENTS,
    defaultChoice: DEFAULT_POD_SKIN.accent,
    defaultName: "Gold",
  },
  {
    key: "patterns",
    label: "Backgrounds",
    singular: "background",
    where: "The ground behind a pod's page.",
    choices: POD_PATTERNS,
    defaultChoice: DEFAULT_POD_SKIN.pattern,
    defaultName: "Grid",
  },
  {
    key: "places",
    label: "Places",
    singular: "place",
    where: "A pod's banner and the art of a player's card.",
    choices: BANNER_SCENES,
    defaultChoice: DEFAULT_BANNER_SCENE,
    defaultName: "Blind Eternities",
  },
  {
    key: "bodies",
    label: "Bodies",
    singular: "body",
    where: "The character on a player's card.",
    choices: CARD_BODIES,
    defaultChoice: DEFAULT_PLAYER_CARD.body,
    defaultName: "Sturdy",
  },
  {
    key: "hairs",
    label: "Hair styles",
    singular: "hair style",
    where: "The character on a player's card.",
    choices: CARD_HAIRS,
    defaultChoice: DEFAULT_PLAYER_CARD.hair,
    defaultName: "Short",
  },
  {
    key: "skins",
    label: "Skins",
    singular: "skin",
    where: "The character on a player's card.",
    choices: CARD_SKINS,
    defaultChoice: DEFAULT_PLAYER_CARD.skin,
    defaultName: "Light",
  },
];

/** The trophies that are built, which are the only ones that can be switched. */
export const SWITCHABLE_TROPHIES: readonly TrophyDefinition[] = BUILT_TROPHIES;

function offered<T extends string>(all: readonly T[], off: readonly string[]): T[] {
  return all.filter((choice) => !off.includes(choice));
}

/** What is offered, once the switched-off choices are taken out. */
export function siteOptionsOf(switches: SiteSwitches): SiteOptions {
  return {
    accents: offered(POD_ACCENTS, switches.accents),
    patterns: offered(POD_PATTERNS, switches.patterns),
    places: offered(BANNER_SCENES, switches.places),
    bodies: offered(CARD_BODIES, switches.bodies),
    hairs: offered(CARD_HAIRS, switches.hairs),
    skins: offered(CARD_SKINS, switches.skins),
    trophies: offered(
      BUILT_TROPHIES.map((trophy) => trophy.id),
      switches.trophies,
    ),
  };
}

/** True when a choice is offered, by the list it belongs to. */
export function isOffered(options: SiteOptions, list: keyof Omit<SiteOptions, "trophies">, choice: string): boolean {
  return (options[list] as readonly string[]).includes(choice);
}

/**
 * Why a set of switches cannot be saved, or null when it can. A choice that
 * a new pod or the default card starts with stays offered, so there is
 * always something to start with.
 */
export function switchesProblem(switches: SiteSwitches): { list: keyof SiteSwitches; message: string } | null {
  for (const list of SITE_CHOICE_LISTS) {
    if (list.choices.includes(list.defaultChoice) && (switches[list.key] as readonly string[]).includes(list.defaultChoice)) {
      return {
        list: list.key,
        message: `The ${list.singular} ${list.defaultName} is where every pod or card starts, so it stays offered.`,
      };
    }
  }
  return null;
}
