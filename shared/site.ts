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
import { EMPTY_CELL, PALETTE_NAME_SET } from "./palette";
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

/** The two text fonts of the app, each of which the administrator may replace. */
export const FONT_SLOTS = ["display", "body"] as const;

export type FontSlot = (typeof FONT_SLOTS)[number];

/** The font file formats a browser can use, as the app names them. */
export const FONT_FORMATS = ["woff2", "woff", "truetype", "opentype"] as const;

export type FontFormat = (typeof FONT_FORMATS)[number];

/** The app's own font for each slot, which stands in until the administrator uploads one and returns when they remove it. */
export const OWN_FONTS: Record<FontSlot, { family: string; note: string }> = {
  display: { family: "Jersey 15", note: "Titles, headings, ranks and scores." },
  body: { family: "Pixelify Sans", note: "Everything that is read." },
};

/** What a slot is called, for the page. */
export const FONT_SLOT_NAMES: Record<FontSlot, string> = {
  display: "Display font",
  body: "Body font",
};

/** The family name an uploaded font is given in the page's styles, one per slot. */
export const SITE_FONT_FAMILIES: Record<FontSlot, string> = {
  display: "Site Display",
  body: "Site Body",
};

/** The content type a font file is served with, by format. */
export const FONT_CONTENT_TYPES: Record<FontFormat, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  truetype: "font/ttf",
  opentype: "font/otf",
};

/** The hint a style sheet gives with a font file's address, by format. */
export const FONT_FORMAT_HINTS: Record<FontFormat, string> = {
  woff2: "woff2",
  woff: "woff",
  truetype: "truetype",
  opentype: "opentype",
};

/**
 * The format of a font file, told from its first bytes, or null when the
 * bytes are not a font file the app accepts. The type is read from the file
 * itself and never from its name or from what a request claims.
 */
export function fontFormatOf(bytes: Uint8Array): FontFormat | null {
  const text = (length: number) => String.fromCharCode(...bytes.slice(0, length));
  if (bytes.length >= 4) {
    const start = text(4);
    if (start === "wOF2") return "woff2";
    if (start === "wOFF") return "woff";
    if (start === "OTTO") return "opentype";
    if (start === "true") return "truetype";
    // A TrueType file opens with its version number, 1.0, written as 0x00010000: the bytes 00 01 00 00.
    if (bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) return "truetype";
  }
  return null;
}

/** The name a file is shown by: its last part only, never a path, and never longer than `max` characters. */
export function fontFileNameOf(name: string, max: number): string {
  const last = name.split(/[\\/]/).pop() ?? "";
  const cleaned = last.replace(/[\u0000-\u001f]/g, "").trim();
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

/** The pictures the administrator may replace with an uploaded PNG, and where each stands. */
export const PICTURE_ICON_SLOTS = ["pod-settings", "invite-link", "add-player", "sound-on", "sound-off"] as const;

export type PictureIconSlot = (typeof PICTURE_ICON_SLOTS)[number];

export type PictureIcon = {
  label: string;
  /** One line that says where the picture stands. */
  where: string;
  /** The size it is shown at, in CSS px. */
  shownAt: number;
};

/** Each picture slot, as the Admin page names it. */
export const PICTURE_ICONS: Record<PictureIconSlot, PictureIcon> = {
  "pod-settings": { label: "Pod settings key", where: "The owner strip of a pod's page.", shownAt: 32 },
  "invite-link": { label: "Invite link key", where: "The owner strip of a pod's page.", shownAt: 32 },
  "add-player": { label: "Add player key", where: "The owner strip of a pod's page.", shownAt: 32 },
  "sound-on": { label: "Sound key, on", where: "The top bar of every page.", shownAt: 24 },
  "sound-off": { label: "Sound key, off", where: "The top bar of every page, while sound is off.", shownAt: 24 },
};

/** The largest picture, in pixels on a side, and the largest file, in bytes. */
export const PICTURE_MAX_SIDE = 64;
export const PICTURE_MAX_BYTES = 64 * 1024;

/** The ten glyphs the app draws itself, by name, as `glyphCells` knows them. */
export const PIXEL_GLYPH_SLOTS = ["bracket", "seasons", "podium", "target", "links", "moon", "swords", "star", "cup", "dice"] as const;

/** The eight symbols a player's card can carry, by id. */
export const SET_SYMBOL_SLOTS = ["star", "sun", "wave", "moon", "peak", "leaf", "tower", "orbit"] as const;

/** A pixel icon's slot: a glyph (`glyph:dice`) or a card's symbol (`symbol:sun`). */
export type PixelIconSlot = `glyph:${(typeof PIXEL_GLYPH_SLOTS)[number]}` | `symbol:${(typeof SET_SYMBOL_SLOTS)[number]}`;

/** A pixel icon is a square grid of this many cells on a side, each a palette name or an empty cell. */
export const PIXEL_ICON_SIZE = 12;

export type PixelIconCells = readonly (readonly string[])[];

/** One pixel icon the administrator may replace, as the Admin page names it. */
export type PixelIcon = {
  slot: PixelIconSlot;
  kind: "glyph" | "symbol";
  label: string;
  /** What the app's own icon pictures, in the words its drawing uses. */
  where: string;
};

/** Every pixel icon, glyphs first, then the symbols of a card. */
export const PIXEL_ICONS: readonly PixelIcon[] = [
  { slot: "glyph:bracket", kind: "glyph", label: "Brackets", where: "Five steps, each one lit: the brackets a table may play at." },
  { slot: "glyph:seasons", kind: "glyph", label: "Calendar", where: "A calendar page with four marks: the four-month seasons." },
  { slot: "glyph:podium", kind: "glyph", label: "Podium", where: "A rostrum of three places, with a star over the first." },
  { slot: "glyph:target", kind: "glyph", label: "Target", where: "Three rings and a bullseye: the best win rate." },
  { slot: "glyph:links", kind: "glyph", label: "Linked rings", where: "Two rings that share a link: a pair." },
  { slot: "glyph:moon", kind: "glyph", label: "Moon", where: "The night a game was played: a crescent moon." },
  { slot: "glyph:swords", kind: "glyph", label: "Crossed swords", where: "The games themselves." },
  { slot: "glyph:star", kind: "glyph", label: "Star", where: "The record." },
  { slot: "glyph:cup", kind: "glyph", label: "Cup", where: "A cup with two handles: the trophy room." },
  { slot: "glyph:dice", kind: "glyph", label: "Die", where: "A die showing five: the randomizer on the player card." },
  { slot: "symbol:star", kind: "symbol", label: "The ether", where: "A set symbol on a player's card." },
  { slot: "symbol:sun", kind: "symbol", label: "The plains", where: "A set symbol on a player's card." },
  { slot: "symbol:wave", kind: "symbol", label: "The island", where: "A set symbol on a player's card." },
  { slot: "symbol:moon", kind: "symbol", label: "The swamp", where: "A set symbol on a player's card." },
  { slot: "symbol:peak", kind: "symbol", label: "The mountain", where: "A set symbol on a player's card." },
  { slot: "symbol:leaf", kind: "symbol", label: "The forest", where: "A set symbol on a player's card." },
  { slot: "symbol:tower", kind: "symbol", label: "The city", where: "A set symbol on a player's card." },
  { slot: "symbol:orbit", kind: "symbol", label: "The blind eternities", where: "A set symbol on a player's card." },
];

export function isPictureIconSlot(value: string): value is PictureIconSlot {
  return (PICTURE_ICON_SLOTS as readonly string[]).includes(value);
}

export function isPixelIconSlot(value: string): value is PixelIconSlot {
  return PIXEL_ICONS.some((icon) => icon.slot === value);
}

/**
 * Why a grid cannot be a pixel icon, or null when it can. A glyph is twelve
 * rows of twelve cells, each a color of the Cabinet 64 or empty. A card's
 * symbol is the same, in one color only, because it is stamped in a single
 * ink like the app's own symbols.
 */
export function pixelIconProblem(cells: unknown, kind: "glyph" | "symbol"): string | null {
  if (!Array.isArray(cells) || cells.length !== PIXEL_ICON_SIZE) {
    return `Draw the icon as ${PIXEL_ICON_SIZE} rows.`;
  }
  const colors = new Set<string>();
  for (const row of cells) {
    if (!Array.isArray(row) || row.length !== PIXEL_ICON_SIZE) {
      return `Draw each row with ${PIXEL_ICON_SIZE} cells.`;
    }
    for (const cell of row) {
      if (typeof cell !== "string") return "Each cell is a color's name, or a dot for an empty cell.";
      if (cell === EMPTY_CELL) continue;
      if (!PALETTE_NAME_SET.has(cell)) return `"${cell}" is not a color of the palette.`;
      colors.add(cell);
    }
  }
  if (colors.size === 0) return "Draw something: the icon is empty.";
  if (kind === "symbol" && colors.size > 1) return "A card's symbol is drawn in one color only.";
  return null;
}

/**
 * Why bytes cannot be the picture of an icon, or null when they can. The
 * type is read from the bytes: a PNG file, no larger than `maxBytes`, whose
 * picture is at most `maxSide` pixels on a side.
 */
export function pngProblem(bytes: Uint8Array, maxBytes: number, maxSide: number): string | null {
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || !PNG.every((value, index) => bytes[index] === value)) {
    return "That is not a PNG picture.";
  }
  if (bytes.length > maxBytes) {
    const largest = maxBytes < 1024 ? `${maxBytes} bytes` : `${Math.round(maxBytes / 1024)} KB`;
    return `Use a picture of at most ${largest}.`;
  }
  // The width and the height are the first two numbers of the file's header, four bytes each.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0 || width > maxSide || height > maxSide) {
    return `Use a picture of at most ${maxSide} by ${maxSide} pixels.`;
  }
  return null;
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
