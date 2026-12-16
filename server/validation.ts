/**
 * Request body validation. Every function here is pure so it can be tested
 * without a server, a database or a network.
 */
import {
  FLAVOR_TAGS,
  LIMITS,
  ONE_SIDEDNESS_MAX,
  ONE_SIDEDNESS_MIN,
  POD_ACCENTS,
  POD_PATTERNS,
  isFlavorTag,
  type FlavorTag,
  type PodAccent,
  type PodPattern,
  type PodRole,
} from "../shared/api";
import { isIsoDate } from "../shared/season";
import { BUILT_TROPHIES } from "../shared/trophies";

export type FieldErrors = Record<string, string>;

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: FieldErrors };

export type PlayerDraft = {
  name: string;
  commanderCardId: string | null;
};

export type PodDraft = {
  name: string;
  tagline: string | null;
  isPrivate: boolean;
  players: PlayerDraft[];
};

export type GameDraft = {
  playedOn: string;
  winnerId: string;
  table: { playerId: string; commanderCardId: string | null }[];
  flavor: FlavorTag[];
  howWon: string | null;
  oneSidedness: number | null;
  notes: string | null;
  turnCount: number;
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
  pinnedCommanderCardId?: string | null;
};

export type PodUpdateDraft = {
  name?: string;
  tagline?: string | null;
  isPrivate?: boolean;
  accent?: PodAccent;
  pattern?: PodPattern;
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

export function validatePodInput(body: unknown): Validation<PodDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};

  const name = text(body.name);
  if (name === null || name.length === 0) {
    fields.name = "Give the pod a name.";
  } else if (name.length > LIMITS.podName) {
    fields.name = `Use at most ${LIMITS.podName} characters.`;
  }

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

  if (Object.keys(fields).length > 0 || name === null || typeof isPrivate !== "boolean") {
    return { ok: false, fields };
  }

  return { ok: true, value: { name, tagline, isPrivate, players: playerList.players } };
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

  const table: { playerId: string; commanderCardId: string | null }[] = [];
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
      table.push({ playerId: playerId ?? "", commanderCardId });
    });
  }

  const winnerId = text(body.winnerId);
  if (winnerId === null || winnerId.length === 0) {
    fields.winnerId = "Choose the winner.";
  } else if (!playerIds.has(winnerId)) {
    fields.winnerId = "The winner must be one of the players at the table.";
  }

  const flavor: FlavorTag[] = [];
  if (!Array.isArray(body.flavor)) {
    fields.flavor = "Send an array of flavor tags.";
  } else {
    const seen = new Set<string>();
    body.flavor.forEach((tag, index) => {
      if (!isFlavorTag(tag)) {
        fields.flavor = `Use tags from: ${FLAVOR_TAGS.join(", ")}.`;
        return;
      }
      if (seen.has(tag)) {
        fields[`flavor[${index}]`] = "Each tag can appear only once.";
        return;
      }
      seen.add(tag);
      flavor.push(tag);
    });
  }

  const howWon = optionalText(body.howWon, "howWon", LIMITS.howWon, fields);
  const notes = optionalText(body.notes, "notes", LIMITS.notes, fields);

  let oneSidedness: number | null = null;
  if (body.oneSidedness !== undefined && body.oneSidedness !== null) {
    const value = body.oneSidedness;
    if (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= ONE_SIDEDNESS_MIN &&
      value <= ONE_SIDEDNESS_MAX
    ) {
      oneSidedness = value;
    } else {
      fields.oneSidedness = `Use a whole number from ${ONE_SIDEDNESS_MIN} to ${ONE_SIDEDNESS_MAX}, or null.`;
    }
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

  if (Object.keys(fields).length > 0 || playedOn === null || turnCount === null) {
    return { ok: false, fields };
  }

  return {
    ok: true,
    value: {
      playedOn,
      winnerId: winnerId ?? "",
      table,
      flavor,
      howWon,
      oneSidedness,
      notes,
      turnCount,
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

  if (body.pinnedCommanderCardId !== undefined) {
    value.pinnedCommanderCardId = commanderId(
      body.pinnedCommanderCardId,
      "pinnedCommanderCardId",
      fields,
    );
  }

  if (
    body.name === undefined &&
    body.commanderCardId === undefined &&
    body.tagline === undefined &&
    body.accent === undefined &&
    body.pinnedCommanderCardId === undefined
  ) {
    fields.body = "Send a new name, commander, tagline, accent or pinned commander.";
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

export function validatePodUpdateInput(body: unknown): Validation<PodUpdateDraft> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  const fields: FieldErrors = {};
  const value: PodUpdateDraft = {};

  if (body.name !== undefined) {
    const name = text(body.name);
    if (name === null || name.length === 0) {
      fields.name = "Give the pod a name.";
    } else if (name.length > LIMITS.podName) {
      fields.name = `Use at most ${LIMITS.podName} characters.`;
    } else {
      value.name = name;
    }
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

  if (
    body.name === undefined &&
    body.tagline === undefined &&
    body.isPrivate === undefined &&
    body.accent === undefined &&
    body.pattern === undefined
  ) {
    fields.body = "Change the name, tagline, privacy, accent, pattern, or several of them.";
  }

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

const POD_ROLES: readonly PodRole[] = ["owner", "recorder", "member"];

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

/** A TrophySettingsRequest: the ids of the switched-off trophies. */
export function validateTrophySettingsInput(body: unknown): Validation<string[]> {
  if (!isRecord(body)) return { ok: false, fields: { body: "Send a JSON object." } };

  if (!Array.isArray(body.disabled)) {
    return { ok: false, fields: { disabled: "Send an array of trophy ids." } };
  }

  const fields: FieldErrors = {};
  const disabled = new Set<string>();
  const builtIds = new Set(BUILT_TROPHIES.map((trophy) => trophy.id));

  body.disabled.forEach((id, index) => {
    if (typeof id !== "string" || !builtIds.has(id)) {
      fields[`disabled[${index}]`] = "This is not a trophy that can be switched off.";
    } else {
      disabled.add(id);
    }
  });

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: [...disabled] };
}
