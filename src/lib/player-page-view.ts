/** The player page's own rules: its editable line, accent and pinned commander. */
import {
  LIMITS,
  type CommanderCard,
  type PlayerSummary,
  type PodAccent,
  type PodSkin,
  type UpdatePlayerRequest,
} from "@shared/api";
import type { PlayerCommanderLine } from "@shared/stats";

import { resolveAccent } from "@/lib/pod-skin";
import { rootFieldPath } from "@/lib/api-fields";

export type PlayerPageValues = {
  tagline: string;
  accent: PodAccent | null;
  pinnedCommander: CommanderCard | null;
};

export type PlayerPageErrors = Partial<Record<"tagline" | "accent" | "pinnedCommanderCardId" | "form", string>>;

export type DisplayCommanderLine = PlayerCommanderLine & {
  /** True for the commander the player pinned to the top. */
  pinned: boolean;
};

export function playerPageFromPlayer(player: PlayerSummary): PlayerPageValues {
  return {
    tagline: player.tagline ?? "",
    accent: player.accent ?? null,
    pinnedCommander: player.pinnedCommander ?? null,
  };
}

export function validatePlayerPage(values: PlayerPageValues): PlayerPageErrors {
  const errors: PlayerPageErrors = {};
  if (values.tagline.trim().length > LIMITS.playerTagline) {
    errors.tagline = `Keep the line to ${LIMITS.playerTagline} characters.`;
  }
  return errors;
}

export function hasPlayerPageErrors(errors: PlayerPageErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function playerPageRequest(values: PlayerPageValues): UpdatePlayerRequest {
  const tagline = values.tagline.trim();
  return {
    tagline: tagline ? tagline : null,
    accent: values.accent,
    pinnedCommanderCardId: values.pinnedCommander?.id ?? null,
  };
}

export function playerPageChanged(values: PlayerPageValues, player: PlayerSummary): boolean {
  const current = playerPageFromPlayer(player);
  return (
    values.tagline.trim() !== current.tagline.trim() ||
    values.accent !== current.accent ||
    (values.pinnedCommander?.id ?? null) !== (current.pinnedCommander?.id ?? null)
  );
}

export function mapPlayerPageErrors(fields: Record<string, string> | undefined): PlayerPageErrors {
  const errors: PlayerPageErrors = {};
  for (const [path, message] of Object.entries(fields ?? {})) {
    const root = rootFieldPath(path);
    if (root === "tagline" || root === "accent" || root === "pinnedCommanderCardId") {
      if (!errors[root]) errors[root] = message;
    } else if (!errors.form) {
      errors.form = message;
    }
  }
  return errors;
}

/** The accent the player's page wears: their own, else the pod's. */
export function playerAccent(player: Pick<PlayerSummary, "accent">, skin: PodSkin): PodAccent {
  return resolveAccent(player.accent, skin.accent);
}

/**
 * The commanders list with the pinned card first. A pin that has not been
 * played still appears, with no wins or games, so the player can show it.
 */
export function commandersWithPinned(
  lines: readonly PlayerCommanderLine[],
  pinned: CommanderCard | null,
): DisplayCommanderLine[] {
  if (!pinned) return lines.map((line) => ({ ...line, pinned: false }));

  const found = lines.find((line) => line.commander.id === pinned.id);
  if (found) {
    return [
      { ...found, pinned: true },
      ...lines.filter((line) => line.commander.id !== pinned.id).map((line) => ({ ...line, pinned: false })),
    ];
  }
  return [
    { commander: pinned, games: 0, wins: 0, pinned: true },
    ...lines.map((line) => ({ ...line, pinned: false })),
  ];
}
