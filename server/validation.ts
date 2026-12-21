/**
 * Request body validation. Every function here is pure so it can be tested
 * without a server, a database or a network.
 */
import {
  BANNER_SCENES,
  CARD_ARTS,
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  POD_ACCENTS,
  POD_PATTERNS,
  PROFILE_VISIBILITIES,
  STATS_VISIBILITIES,
  type AccountSettings,
  type BannerScene,
  type ManaColor,
  type PodAccent,
  type PodPattern,
  type PodRole,
  type PlayerCard,
  type ProfileVisibility,
  type StatsVisibility,
} from "../shared/api";
import {
  accountIdProblem,
  displayNameProblem,
  hashtagProblem,
} from "../shared/account-name";
import { cleanBracket, isBracket } from "../shared/bracket";
import { podNameForStorage, typedPodNameProblem } from "../shared/pod-name";
import { isIsoDate } from "../shared/season";
import { SITE_CHOICE_LISTS, SWITCHABLE_TROPHIES, type SiteSwitches } from "../shared/site";
import { timeZoneFrom } from "../shared/time-zone";

export type FieldErrors = Record<string, string>;

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: FieldErrors };

/** The mana colors in the order a cost shows them. */
const MANA_COLORS: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

export type PlayerDraft = {
  name: string;
  commanderCardId: string | null;
};

export type PodDraft = {
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  players: PlayerDraft[];
  /** The place in `players` of the name the creator claims as their own, or null for none. */
  claimedPlayerIndex: number | null;
};

export type GameDraft = {
  playedOn: string;
  winnerId: string;
  table: { playerId: string; commanderCardId: string | null; turnOneSolRing: boolean }[];
  howWon: string | null;
  /** How one-sided the game was, from ONE_SIDEDNESS_MIN to ONE_SIDEDNESS_MAX. */
  oneSidedness: number;
  notes: string | null;
  turnCount: number;
  /** The bracket the table played at, from LIMITS.bracketMin to LIMITS.bracketMax in tenths. */
  bracket: number;
};

export type CreatePlayerDraft = {
  name: string;
  commanderCardId: string | null;
};

export type UpdatePlayerDraft = {
  name?: string;
  commanderCardId?: string | null;
  tagline?: string | null;
  accent?: PodAccent | null;
};

export type PodUpdateDraft = {
  name?: string;
  tagline?: string | null;
  isPrivate?: boolean;
  accent?: PodAccent;
  pattern?: PodPattern;
  /** The pod's locality, as a time zone name spelled the way the runtime spells it. */
  timeZone?: string;
};

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]+$/;

/** The optional idempotency header of a save request. */
export function validateIdempotencyKey(
  value: string | undefined,
): { ok: true; key: string | null } | { ok: false; fields: FieldErrors } {
  if (value === undefined) return { ok: true, key: null };

  if (value.length < LIMITS.idempotencyKeyMin || value.length > LIMITS.idempotencyKeyMax) {
    return {
      ok: false,
      fields: {
        idempotencyKey: `Use ${LIMITS.idempotencyKeyMin} to ${LIMITS.idempotencyKeyMax} characters.`,
      },
    };
  }
  if (!IDEMPOTENCY_KEY.test(value)) {
    return {
      ok: false,
      fields: { idempotencyKey: "Use only letters, digits, hyphens and underscores." },
    };
  }
  return { ok: true, key: value };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

/** Reads a commander card id that may be null, undefined or a non-empty string. */
function commanderId(value: unknown, field: string, fields: FieldErrors): string | null {
  if (value === undefined || value === null) return null;
  const id = text(value);
  if (id === null || id.length === 0) {
    fields[field] = "Use a Scryfall card id or null.";
    return null;
  }
  return id;
}

/** Reads a word that must be one of a fixed list, such as a banner scene. */
function listedWord(
  value: unknown,
  words: readonly string[],
  field: string,
  fields: FieldErrors,
): string | null {
  if (typeof value !== "string" || !words.includes(value)) {
    fields[field] = `Use one of: ${words.join(", ")}.`;
    return null;
  }
  return value;
}

/** An UpdatePodBannerRequest: the scene a pod's banner is set in. */
export function validatePodBannerInput(body: unknown): Validation<BannerScene> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const scene = listedWord(body.scene, BANNER_SCENES, "scene", fields);
  if (scene === null) return { ok: false, fields };
  return { ok: true, value: scene as BannerScene };
}

/**
 * An UpdateMeRequest: the account's player card, sent as a whole. Every part
 * must be one the agreement names. The mana colors come back once each and in
 * the order W, U, B, R, G, whatever order they arrived in; an empty flavor
 * text is kept as null, so the card's text box stays empty.
 */
export function validateUpdateMeInput(body: unknown): Validation<PlayerCard> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  if (!isRecord(body.card)) return { ok: false, fields: { card: "Send the whole player card." } };

  const card = body.card;
  const fields: FieldErrors = {};
  const part = <T extends string>(value: unknown, words: readonly T[], field: string): T | null =>
    listedWord(value, words, field, fields) as T | null;

  const bodyType = part(card.body, CARD_BODIES, "card.body");
  const hair = part(card.hair, CARD_HAIRS, "card.hair");
  const skin = part(card.skin, CARD_SKINS, "card.skin");
  const art = part(card.art, CARD_ARTS, "card.art");

  let colors: ManaColor[] | null = [];
  if (!Array.isArray(card.colors)) {
    fields["card.colors"] = "Send the mana colors as a list, which may be empty.";
  } else if (card.colors.some((color) => typeof color !== "string" || !(MANA_COLORS as readonly string[]).includes(color))) {
    fields["card.colors"] = `Use only ${MANA_COLORS.join(", ")}.`;
  } else {
    colors = MANA_COLORS.filter((color) => (card.colors as string[]).includes(color));
  }

  let flavor: string | null = null;
  if (card.flavor !== undefined && card.flavor !== null) {
    const text = card.flavor;
    if (typeof text !== "string") {
      fields["card.flavor"] = "Use text or null.";
    } else if (text.trim().length > LIMITS.cardFlavor) {
      fields["card.flavor"] = `Use at most ${LIMITS.cardFlavor} characters.`;
    } else {
      flavor = text.trim() || null;
    }
  }

  if (Object.keys(fields).length > 0 || bodyType === null || hair === null || skin === null || art === null || colors === null) {
    return { ok: false, fields };
  }
  return { ok: true, value: { body: bodyType, hair, skin, art, colors, flavor } };
}

function validatePlayerList(value: unknown): { players: PlayerDraft[]; fields: FieldErrors } {
  const fields: FieldErrors = {};
  const players: PlayerDraft[] = [];

  if (!Array.isArray(value)) {
    fields.players = "Send an array of players.";
    return { players, fields };
  }
  if (value.length > LIMITS.playersPerPod) {
    fields.players = `At most ${LIMITS.playersPerPod} players.`;
  }

  const seen = new Set<string>();
  value.forEach((entry, index) => {
    const prefix = `players[${index}]`;
    if (!isRecord(entry)) {
      fields[`${prefix}.name`] = "Send a player object.";
      return;
    }

    const name = text(entry.name);
    if (name === null || name.length === 0) {
      fields[`${prefix}.name`] = "Give the player a name.";
    } else if (name.length > LIMITS.playerName) {
      fields[`${prefix}.name`] = `Use at most ${LIMITS.playerName} characters.`;
    } else {
      const key = name.toLowerCase();
      if (seen.has(key)) {
        fields[`${prefix}.name`] = "Each player name must be unique, ignoring case.";
      } else {
        seen.add(key);
      }
    }

    const commanderCardId = commanderId(entry.commanderCardId, `${prefix}.commanderCardId`, fields);
    if (name !== null && name.length > 0) players.push({ name, commanderCardId });
  });

  return { players, fields };
}

/** The pod's name in a request body: trimmed, with its spaces kept as underscores, or a problem under `name`. */
function podNameField(value: unknown, fields: FieldErrors): string | null {
  const typed = text(value);
  if (typed === null || typed.length === 0) {
    fields.name = "Give the pod a name.";
    return null;
  }
  // The rules are the shared ones in shared/pod-name.ts, the same helper the web app uses.
  const problem = typedPodNameProblem(typed);
  if (problem) {
    fields.name = problem;
    return null;
  }
  return podNameForStorage(typed);
}

export function validatePodInput(body: unknown): Validation<PodDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const name = podNameField(body.name, fields);

  let tagline: string | null = null;
  if (body.tagline !== undefined && body.tagline !== null) {
    const value = text(body.tagline);
    if (value === null) {
      fields.tagline = "Use text or null.";
    } else if (value.length > LIMITS.podTagline) {
      fields.tagline = `Use at most ${LIMITS.podTagline} characters.`;
    } else if (value.length > 0) {
      tagline = value;
    }
  }

  const isPrivate = body.isPrivate;
  if (typeof isPrivate !== "boolean") fields.isPrivate = "Use true or false.";

  const playerList = validatePlayerList(body.players);
  Object.assign(fields, playerList.fields);

  // The creator may claim one roster name as their own: its place in the list, or nothing.
  let claimedPlayerIndex: number | null = null;
  if (body.claimedPlayerIndex !== undefined && body.claimedPlayerIndex !== null) {
    const index = body.claimedPlayerIndex;
    if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= playerList.players.length) {
      fields.claimedPlayerIndex = "Name one of the pod's players by its place in the list, or send null.";
    } else {
      claimedPlayerIndex = index;
    }
  }

  if (Object.keys(fields).length > 0 || name === null || typeof isPrivate !== "boolean") {
    return { ok: false, fields };
  }

  return { ok: true, value: { name, tagline, isPrivate, players: playerList.players, claimedPlayerIndex } };
}

export function validateGameInput(
  body: unknown,
  options: { today: string; roster: ReadonlySet<string> },
): Validation<GameDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};

  const playedOn = text(body.playedOn);
  if (playedOn === null || !isIsoDate(playedOn)) {
    fields.playedOn = "Use a real date written as YYYY-MM-DD.";
  } else if (playedOn > options.today) {
    fields.playedOn = "The day of play can't be in the future.";
  }

  const table: { playerId: string; commanderCardId: string | null; turnOneSolRing: boolean }[] = [];
  const playerIds = new Set<string>();

  if (!Array.isArray(body.table)) {
    fields.table = "Send an array of players at the table.";
  } else {
    if (body.table.length < LIMITS.tableMin || body.table.length > LIMITS.tableMax) {
      fields.table = `Seat between ${LIMITS.tableMin} and ${LIMITS.tableMax} players.`;
    }
    body.table.forEach((entry, index) => {
      const prefix = `table[${index}]`;
      if (!isRecord(entry)) {
        fields[`${prefix}.playerId`] = "Send a table seat object.";
        return;
      }
      const playerId = text(entry.playerId);
      if (playerId === null || playerId.length === 0) {
        fields[`${prefix}.playerId`] = "Choose a player.";
      } else if (!options.roster.has(playerId)) {
        fields[`${prefix}.playerId`] = "This player is not on the pod's roster.";
      } else if (playerIds.has(playerId)) {
        fields[`${prefix}.playerId`] = "A player can only sit at the table once.";
      } else {
        playerIds.add(playerId);
      }

      const commanderCardId = commanderId(entry.commanderCardId, `${prefix}.commanderCardId`, fields);
      // The mark is optional: leaving it out means this player had no turn 1 Sol Ring.
      let turnOneSolRing = false;
      if (entry.turnOneSolRing !== undefined) {
        if (typeof entry.turnOneSolRing !== "boolean") {
          fields[`${prefix}.turnOneSolRing`] = "Use true or false.";
        } else {
          turnOneSolRing = entry.turnOneSolRing;
        }
      }
      table.push({ playerId: playerId ?? "", commanderCardId, turnOneSolRing });
    });
  }

  const winnerId = text(body.winnerId);
  if (winnerId === null || winnerId.length === 0) {
    fields.winnerId = "Choose the winner.";
  } else if (!playerIds.has(winnerId)) {
    fields.winnerId = "The winner must be one of the players at the table.";
  }

  // Flavor tags are no longer accepted: the players who had a turn 1 Sol Ring
  // carry the mark instead, and one-sidedness carries the rest.
  if (body.flavor !== undefined) {
    fields.flavor = "Flavor tags are no longer saved. Mark the players who had a turn 1 Sol Ring instead.";
  }

  const howWon = optionalText(body.howWon, "howWon", LIMITS.howWon, fields);
  const notes = optionalText(body.notes, "notes", LIMITS.notes, fields);

  // How one-sided the game was and the bracket are both asked of every game
  // recorded now; only games saved before they were asked stand without them.
  let oneSidedness = 0;
  const score = body.oneSidedness;
  if (
    typeof score === "number" &&
    Number.isInteger(score) &&
    score >= ONE_SIDEDNESS_MIN &&
    score <= ONE_SIDEDNESS_MAX
  ) {
    oneSidedness = score;
  } else {
    fields.oneSidedness = `Use a whole number from ${ONE_SIDEDNESS_MIN} to ${ONE_SIDEDNESS_MAX}.`;
  }

  let turnCount: number | null = null;
  const turnValue = body.turnCount;
  if (
    typeof turnValue === "number" &&
    Number.isInteger(turnValue) &&
    turnValue >= LIMITS.turnCountMin &&
    turnValue <= LIMITS.turnCountMax
  ) {
    turnCount = turnValue;
  } else {
    fields.turnCount = `Use a whole number from ${LIMITS.turnCountMin} to ${LIMITS.turnCountMax}.`;
  }

  let bracket = 0;
  if (isBracket(body.bracket)) {
    bracket = cleanBracket(body.bracket);
  } else {
    fields.bracket = `Use a number from ${LIMITS.bracketMin} to ${LIMITS.bracketMax} in steps of ${LIMITS.bracketStep}.`;
  }

  if (Object.keys(fields).length > 0 || playedOn === null || turnCount === null) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      playedOn,
      winnerId: winnerId ?? "",
      table,
      howWon,
      oneSidedness,
      notes,
      turnCount,
      bracket,
    },
  };
}

function optionalText(
  value: unknown,
  field: string,
  limit: number,
  fields: FieldErrors,
): string | null {
  if (value === undefined || value === null) return null;
  const textValue = text(value);
  if (textValue === null) {
    fields[field] = "Use text or null.";
    return null;
  }
  if (textValue.length > limit) {
    fields[field] = `Use at most ${limit} characters.`;
    return null;
  }
  return textValue.length === 0 ? null : textValue;
}

export function validateCreatePlayerInput(body: unknown): Validation<CreatePlayerDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const name = text(body.name);
  if (name === null || name.length === 0) {
    fields.name = "Give the player a name.";
  } else if (name.length > LIMITS.playerName) {
    fields.name = `Use at most ${LIMITS.playerName} characters.`;
  }
  const commanderCardId = commanderId(body.commanderCardId, "commanderCardId", fields);

  if (Object.keys(fields).length > 0 || name === null) return { ok: false, fields };
  return { ok: true, value: { name, commanderCardId } };
}

export function validateUpdatePlayerInput(body: unknown): Validation<UpdatePlayerDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const value: UpdatePlayerDraft = {};

  if (body.name !== undefined) {
    const name = text(body.name);
    if (name === null || name.length === 0) {
      fields.name = "Give the player a name.";
    } else if (name.length > LIMITS.playerName) {
      fields.name = `Use at most ${LIMITS.playerName} characters.`;
    } else {
      value.name = name;
    }
  }

  if (body.commanderCardId !== undefined) {
    value.commanderCardId = commanderId(body.commanderCardId, "commanderCardId", fields);
  }

  if (body.tagline !== undefined) {
    if (body.tagline === null) {
      value.tagline = null;
    } else {
      const tagline = text(body.tagline);
      if (tagline === null) {
        fields.tagline = "Use text or null.";
      } else if (tagline.length > LIMITS.playerTagline) {
        fields.tagline = `Use at most ${LIMITS.playerTagline} characters.`;
      } else {
        // An empty line removes the tagline.
        value.tagline = tagline.length === 0 ? null : tagline;
      }
    }
  }

  if (body.accent !== undefined) {
    if (body.accent === null) {
      value.accent = null;
    } else if (
      typeof body.accent !== "string" ||
      !(POD_ACCENTS as readonly string[]).includes(body.accent)
    ) {
      fields.accent = `Use one of: ${POD_ACCENTS.join(", ")}.`;
    } else {
      value.accent = body.accent as PodAccent;
    }
  }

  if (
    body.name === undefined &&
    body.commanderCardId === undefined &&
    body.tagline === undefined &&
    body.accent === undefined
  ) {
    fields.body = "Send a new name, commander, tagline or accent.";
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

export type SaveDeckDraft = {
  commanderCardId: string;
  nickname: string | null;
};

/**
 * A SaveDeckRequest: a commander the pod knows, and the nickname the player
 * gave the deck, if any. A nickname that is blank once trimmed is kept as
 * none, so two spellings of "no nickname" do not make two decks.
 */
export function validateSaveDeckInput(body: unknown): Validation<SaveDeckDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const commanderCardId = commanderId(body.commanderCardId, "commanderCardId", fields);
  const nickname = deckNickname(body.nickname, fields);

  // A deck is built around a commander: unlike a roster name's usual commander, it cannot be left without one.
  if (commanderCardId === null && fields.commanderCardId === undefined) {
    fields.commanderCardId = "Choose the deck's commander.";
  }
  if (Object.keys(fields).length > 0 || commanderCardId === null) return { ok: false, fields };
  return { ok: true, value: { commanderCardId, nickname } };
}

/** An UpdateDeckRequest: the deck's nickname, or null to leave it nameless. */
export function validateUpdateDeckInput(body: unknown): Validation<{ nickname: string | null }> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const nickname = deckNickname(body.nickname, fields);

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { nickname } };
}

export type SaveAccountDeckDraft = {
  commanderCardId: string;
  nickname: string | null;
  link: string | null;
};

/**
 * A SaveAccountDeckRequest: a commander, and the nickname and the link the
 * account gave the deck, if any. A blank nickname or link is kept as none.
 */
export function validateSaveAccountDeckInput(body: unknown): Validation<SaveAccountDeckDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const commanderCardId = commanderId(body.commanderCardId, "commanderCardId", fields);
  const nickname = deckNickname(body.nickname, fields);
  const link = deckLink(body.link, fields);

  // A deck is built around a commander: it cannot be left without one.
  if (commanderCardId === null && fields.commanderCardId === undefined) {
    fields.commanderCardId = "Choose the deck's commander.";
  }
  if (Object.keys(fields).length > 0 || commanderCardId === null) return { ok: false, fields };
  return { ok: true, value: { commanderCardId, nickname, link } };
}

/** An UpdateAccountDeckRequest: the deck's nickname and its link; either may be null. */
export function validateUpdateAccountDeckInput(body: unknown): Validation<{ nickname: string | null; link: string | null }> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const nickname = deckNickname(body.nickname, fields);
  const link = deckLink(body.link, fields);

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { nickname, link } };
}

/** The link of a deck as it is kept: a trimmed http or https address, or null when none was given. */
function deckLink(value: unknown, fields: FieldErrors): string | null {
  if (value === undefined || value === null) return null;
  const typed = text(value);
  if (typed === null) {
    fields.link = "Use text or null.";
    return null;
  }
  if (typed.length === 0) return null;
  if (typed.length > LIMITS.deckLink) {
    fields.link = `Use at most ${LIMITS.deckLink} characters.`;
    return null;
  }
  let url: URL | null = null;
  try {
    url = new URL(typed);
  } catch {
    url = null;
  }
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:")) {
    fields.link = "Use a web address that starts with http:// or https://.";
    return null;
  }
  return typed;
}

/** The nickname of a deck as it is kept: trimmed, or null when none was given. */
function deckNickname(value: unknown, fields: FieldErrors): string | null {
  if (value === undefined || value === null) return null;
  const typed = text(value);
  if (typed === null) {
    fields.nickname = "Use text or null.";
    return null;
  }
  if (typed.length > LIMITS.deckNickname) {
    fields.nickname = `Use at most ${LIMITS.deckNickname} characters.`;
    return null;
  }
  return typed.length === 0 ? null : typed;
}

export function validatePodUpdateInput(body: unknown): Validation<PodUpdateDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const value: PodUpdateDraft = {};

  if (body.name !== undefined) {
    const name = podNameField(body.name, fields);
    if (name !== null) value.name = name;
  }

  if (body.tagline !== undefined) {
    if (body.tagline === null) {
      value.tagline = null;
    } else {
      const tagline = text(body.tagline);
      if (tagline === null) {
        fields.tagline = "Use text or null.";
      } else if (tagline.length > LIMITS.podTagline) {
        fields.tagline = `Use at most ${LIMITS.podTagline} characters.`;
      } else {
        // An empty tagline removes it.
        value.tagline = tagline.length === 0 ? null : tagline;
      }
    }
  }

  if (body.isPrivate !== undefined) {
    if (typeof body.isPrivate !== "boolean") {
      fields.isPrivate = "Use true or false.";
    } else {
      value.isPrivate = body.isPrivate;
    }
  }

  if (body.accent !== undefined) {
    if (
      typeof body.accent !== "string" ||
      !(POD_ACCENTS as readonly string[]).includes(body.accent)
    ) {
      fields.accent = `Use one of: ${POD_ACCENTS.join(", ")}.`;
    } else {
      value.accent = body.accent as PodAccent;
    }
  }

  if (body.pattern !== undefined) {
    if (
      typeof body.pattern !== "string" ||
      !(POD_PATTERNS as readonly string[]).includes(body.pattern)
    ) {
      fields.pattern = `Use one of: ${POD_PATTERNS.join(", ")}.`;
    } else {
      value.pattern = body.pattern as PodPattern;
    }
  }

  // A locality is a place the runtime knows, not a bare offset or an old
  // alias: the settings page lists the same places.
  if (body.timeZone !== undefined) {
    const timeZone = timeZoneFrom(body.timeZone);
    if (timeZone === null) {
      fields.timeZone = "Choose a time zone from the list.";
    } else {
      value.timeZone = timeZone;
    }
  }

  if (
    body.name === undefined &&
    body.tagline === undefined &&
    body.isPrivate === undefined &&
    body.accent === undefined &&
    body.pattern === undefined &&
    body.timeZone === undefined
  ) {
    fields.body = "Change the name, tagline, privacy, accent, pattern, locality, or several of them.";
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

const POD_ROLES: readonly PodRole[] = ["owner", "recorder", "member"];

/**
 * The account ID in a LinkPlayerByAccountIdRequest. The rules are the shared
 * ones in shared/account-name.ts, the same helper the web app uses.
 */
export function validateLinkAccountIdInput(body: unknown): Validation<string> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const accountId = text(body.accountId);
  if (accountId === null || accountId.length === 0) {
    return { ok: false, fields: { accountId: "Enter the account's ID." } };
  }

  const problem = accountIdProblem(accountId);
  if (problem) return { ok: false, fields: { accountId: problem } };

  return { ok: true, value: accountId };
}

/** The display name and hashtag name in an UpdateIdentityRequest. */
export type IdentityDraft = { displayName: string; hashtag: string };

export function validateIdentityInput(body: unknown): Validation<IdentityDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const displayName = text(body.displayName)?.trim() ?? "";
  const hashtag = text(body.hashtag)?.trim() ?? "";

  const fields: FieldErrors = {};
  const nameProblem = displayNameProblem(displayName);
  const tagProblem = hashtagProblem(hashtag);
  if (nameProblem) fields.displayName = nameProblem;
  if (tagProblem) fields.hashtag = tagProblem;
  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return { ok: true, value: { displayName, hashtag } };
}

/** The signed-in account's settings, all together, in an UpdateMySettingsRequest. */
export function validateSettingsInput(body: unknown): Validation<AccountSettings> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};

  const statsVisibility = body.statsVisibility;
  if (typeof statsVisibility !== "string" || !(STATS_VISIBILITIES as readonly string[]).includes(statsVisibility)) {
    fields.statsVisibility = "Choose who may see your extended stats.";
  }

  const profileVisibility = body.profileVisibility;
  if (
    typeof profileVisibility !== "string" ||
    !(PROFILE_VISIBILITIES as readonly string[]).includes(profileVisibility)
  ) {
    fields.profileVisibility = "Choose who may open your profile.";
  }

  const showPods = typeof body.showPods === "boolean" ? body.showPods : null;
  if (showPods === null) {
    fields.showPods = "Choose whether your profile lists your pods.";
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    value: {
      profileVisibility: profileVisibility as ProfileVisibility,
      // Every field was checked above, and any problem returned before this line.
      showPods: showPods as boolean,
      statsVisibility: statsVisibility as StatsVisibility,
    },
  };
}

/** The role in a MemberRoleRequest. */
export function validateMemberRoleInput(body: unknown): Validation<PodRole> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const role = body.role;
  if (typeof role !== "string" || !(POD_ROLES as readonly string[]).includes(role)) {
    return { ok: false, fields: { role: "Use owner, recorder or member." } };
  }
  return { ok: true, value: role as PodRole };
}

export type AddMemberDraft = { email: string; role: PodRole };

/** An AddMemberRequest: an account's email and the role to give it. */
export function validateAddMemberInput(body: unknown): Validation<AddMemberDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const email = text(body.email);
  if (email === null || email.length === 0) {
    fields.email = "Enter the email the account signed up with.";
  } else if (email.length > LIMITS.email) {
    fields.email = `Use at most ${LIMITS.email} characters.`;
  }

  const role = body.role;
  if (typeof role !== "string" || !(POD_ROLES as readonly string[]).includes(role)) {
    fields.role = "Use owner, recorder or member.";
  }

  if (Object.keys(fields).length > 0 || email === null || typeof role !== "string") {
    return { ok: false, fields };
  }
  return { ok: true, value: { email, role: role as PodRole } };
}

/** An AddAdministratorRequest: the email of the account to appoint as a site administrator. */
export function validateAddAdministratorInput(body: unknown): Validation<{ email: string }> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const email = text(body.email);
  if (email === null || email.length === 0) {
    fields.email = "Enter the email the account signed up with.";
  } else if (email.length > LIMITS.email) {
    fields.email = `Use at most ${LIMITS.email} characters.`;
  }

  if (Object.keys(fields).length > 0 || email === null) {
    return { ok: false, fields };
  }
  return { ok: true, value: { email } };
}

/** A SetPodHiddenRequest: whether the site's administrator hides a pod from the Pods board. */
export function validateSetPodHiddenInput(body: unknown): Validation<{ hidden: boolean }> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };
  if (typeof body.hidden !== "boolean") {
    return { ok: false, fields: { hidden: "Say whether the pod is hidden from the board." } };
  }
  return { ok: true, value: { hidden: body.hidden } };
}

/** A SetSeasonRequest: a season's number and its look, or null to remove its setup. */
export function validateSeasonInput(body: unknown): Validation<{ number: number; accent: PodAccent; scene: BannerScene } | null> {
  if (body === null) return { ok: true, value: null };
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object, or null to remove the season's setup." } };

  const fields: FieldErrors = {};
  if (typeof body.number !== "number" || !Number.isInteger(body.number) || body.number < 0 || body.number > 9999) {
    fields.number = "Use a whole number from 0 to 9999.";
  }
  if (typeof body.accent !== "string" || !(POD_ACCENTS as readonly string[]).includes(body.accent)) {
    fields.accent = "Choose one of the color schemes.";
  }
  if (typeof body.scene !== "string" || !(BANNER_SCENES as readonly string[]).includes(body.scene)) {
    fields.scene = "Choose one of the places.";
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };

  return {
    ok: true,
    value: {
      number: body.number as number,
      accent: body.accent as PodAccent,
      scene: body.scene as BannerScene,
    },
  };
}

/**
 * An UpdateSiteRequest. Only the parts that are present change. The
 * announcement is one paragraph: line breaks become spaces, and text that is
 * empty once trimmed removes it. Each list of switches replaces the whole
 * list of switched-off choices of that kind, and holds only choices the app
 * has; an unknown choice is refused rather than kept.
 */
export function validateSiteInput(
  body: unknown,
): Validation<{ announcement?: string | null; switches?: Partial<SiteSwitches> }> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const value: { announcement?: string | null; switches?: Partial<SiteSwitches> } = {};

  if (body.announcement !== undefined) {
    if (body.announcement !== null && typeof body.announcement !== "string") {
      fields.announcement = "Send the announcement as text, or null to remove it.";
    } else if (body.announcement === null) {
      value.announcement = null;
    } else {
      const text = (body.announcement as string).replace(/\s+/g, " ").trim();
      if (text.length === 0) value.announcement = null;
      else if (text.length > LIMITS.announcement) {
        fields.announcement = `Use at most ${LIMITS.announcement} characters.`;
      } else value.announcement = text;
    }
  }

  if (body.switches !== undefined) {
    const switches = switchesDraft(body.switches);
    if (!switches) fields.switches = "Send the switched-off choices by list, each as a list of names.";
    else {
      for (const problem of switches.problems) fields[`switches.${problem.list}`] = problem.message;
      if (switches.problems.length === 0) value.switches = switches.value;
    }
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  if (Object.keys(value).length === 0) {
    return { ok: false, fields: { body: "Change the announcement or the choices that are offered." } };
  }
  return { ok: true, value };
}

type SwitchesDraft =
  | { value: Partial<SiteSwitches>; problems: { list: string; message: string }[] }
  | undefined;

/** The lists of a request's `switches`, each checked against the choices the app holds. */
function switchesDraft(value: unknown): SwitchesDraft {
  if (!isRecord(value)) return undefined;

  const draft: Partial<SiteSwitches> = {};
  const problems: { list: string; message: string }[] = [];
  for (const list of SITE_CHOICE_LISTS) {
    const raw = value[list.key];
    if (raw === undefined) continue;
    if (!Array.isArray(raw) || raw.some((choice) => typeof choice !== "string")) {
      problems.push({ list: list.key, message: `Send a list of the ${list.label.toLowerCase()} to switch off.` });
      continue;
    }
    const names = raw as string[];
    const unknown = names.find((choice) => !list.choices.includes(choice));
    if (unknown !== undefined) {
      problems.push({ list: list.key, message: `There is no ${list.singular} called "${unknown}".` });
      continue;
    }
    // A name sent twice is one switch.
    (draft as Record<string, string[]>)[list.key] = [...new Set(names)];
  }

  const trophies = value.trophies;
  if (trophies !== undefined) {
    if (!Array.isArray(trophies) || trophies.some((choice) => typeof choice !== "string")) {
      problems.push({ list: "trophies", message: "Send a list of the trophies to switch off." });
    } else {
      const names = trophies as string[];
      const unknown = names.find((id) => !SWITCHABLE_TROPHIES.some((trophy) => trophy.id === id));
      if (unknown !== undefined) {
        problems.push({ list: "trophies", message: `There is no trophy called "${unknown}".` });
      } else {
        draft.trophies = [...new Set(names)];
      }
    }
  }

  return { value: draft, problems };
}
