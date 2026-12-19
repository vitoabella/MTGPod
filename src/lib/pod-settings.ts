/**
 * The settings page's own rules: what makes a pod detail or a player rename
 * valid, which fans of the API's `fields` belong beside which input, and which
 * players have ever played a game (so they must not be removed).
 */
import { LIMITS, type PlayerSummary, type PodSummary, type UpdatePodRequest } from "@shared/api";
import type { StatsResponse } from "@shared/stats";
import { DEFAULT_POD_TIME_ZONE, timeZoneFrom } from "@shared/time-zone";

import { rootFieldPath } from "@/lib/api-fields";

export type PodDetailsValues = {
  name: string;
  tagline: string;
  isPrivate: boolean;
  /** The pod's locality: the time zone that stands for a clock of the locality list, or GMT+00 as "UTC". */
  timeZone: string;
};

export type PodDetailsErrors = Partial<Record<"name" | "tagline" | "timeZone" | "form", string>>;
export type PlayerSettingsErrors = Partial<Record<"name" | "commanderCardId" | "form", string>>;

export function podDetailsFromPod(pod: PodSummary): PodDetailsValues {
  return {
    name: pod.name,
    tagline: pod.tagline ?? "",
    isPrivate: pod.isPrivate,
    // A saved zone that is not a choice of the list, such as a name an engine
    // spells the older way, shows as the clock that keeps the same time; an
    // answer from before localities existed leaves the pod on GMT+00.
    timeZone: timeZoneFrom(pod.timeZone) ?? DEFAULT_POD_TIME_ZONE,
  };
}

export function validatePodDetails(values: PodDetailsValues): PodDetailsErrors {
  const errors: PodDetailsErrors = {};
  const name = values.name.trim();

  if (!name) errors.name = "Give the pod a name.";
  else if (name.length > LIMITS.podName) errors.name = `Keep the name to ${LIMITS.podName} characters.`;

  if (values.tagline.trim().length > LIMITS.podTagline) {
    errors.tagline = `Keep the tagline to ${LIMITS.podTagline} characters.`;
  }

  // The list only offers places the runtime knows, so this guards a stale or
  // hand-made choice.
  if (timeZoneFrom(values.timeZone) === null) errors.timeZone = "Choose a time zone from the list.";

  return errors;
}

export function hasPodDetailsErrors(errors: PodDetailsErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/** The request for `PATCH .../pod`: trimmed, and an empty tagline removes the tagline. */
export function podDetailsRequest(values: PodDetailsValues): UpdatePodRequest {
  const tagline = values.tagline.trim();
  return {
    name: values.name.trim(),
    tagline: tagline ? tagline : null,
    isPrivate: values.isPrivate,
    timeZone: values.timeZone,
  };
}

export function podDetailsChanged(values: PodDetailsValues, pod: PodSummary): boolean {
  const current = podDetailsFromPod(pod);
  return (
    values.name.trim() !== current.name.trim() ||
    values.tagline.trim() !== current.tagline.trim() ||
    values.isPrivate !== current.isPrivate ||
    values.timeZone !== current.timeZone
  );
}

/** The problem with a new player name, or undefined when it can be saved. */
export function playerRenameError(
  name: string,
  players: readonly PlayerSummary[],
  playerId: string,
): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return "Give the player a name.";
  if (trimmed.length > LIMITS.playerName) return `Keep the name to ${LIMITS.playerName} characters.`;
  if (players.some((player) => player.id !== playerId && player.name.toLowerCase() === trimmed.toLowerCase())) {
    return "That name is already on the roster.";
  }
  return undefined;
}

export function playerRenameChanged(name: string, player: PlayerSummary): boolean {
  return name.trim() !== player.name;
}

/** Every player who appears in a stats response with at least one game. */
export function playedPlayerIds(seasonStats: readonly StatsResponse[]): Set<string> {
  const ids = new Set<string>();
  for (const stats of seasonStats) {
    for (const row of stats.standings) {
      if (row.games > 0) ids.add(row.player.id);
    }
  }
  return ids;
}

/**
 * Removal is offered only when the season checks succeeded and the player has no
 * games. Unknown counts as played: a hidden Remove is better than a failed one.
 */
export function canRemovePlayer(
  playerId: string,
  played: ReadonlySet<string>,
  playedKnown: boolean,
): boolean {
  return playedKnown && !played.has(playerId);
}

export function mapPodDetailsErrors(fields: Record<string, string> | undefined): PodDetailsErrors {
  const errors: PodDetailsErrors = {};
  for (const [path, message] of Object.entries(fields ?? {})) {
    const root = rootFieldPath(path);
    if (root === "name" || root === "tagline" || root === "timeZone") {
      if (!errors[root]) errors[root] = message;
    } else if (!errors.form) {
      errors.form = message;
    }
  }
  return errors;
}

export function mapPlayerSettingsErrors(fields: Record<string, string> | undefined): PlayerSettingsErrors {
  const errors: PlayerSettingsErrors = {};
  for (const [path, message] of Object.entries(fields ?? {})) {
    const root = rootFieldPath(path);
    if ((root === "name" || root === "commanderCardId") && !errors[root]) {
      errors[root] = message;
    } else if (!errors.form) {
      errors.form = message;
    }
  }
  return errors;
}
