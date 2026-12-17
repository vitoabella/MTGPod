/** The name a claimed account has in one pod: the line and the accent its player page wears. */
import { LIMITS, type PlayerSummary, type PodAccent, type PodSkin, type UpdatePlayerRequest } from "@shared/api";

import { rootFieldPath } from "@/lib/api-fields";
import { resolveAccent } from "@/lib/pod-skin";

export type PlayerNameValues = {
  tagline: string;
  accent: PodAccent | null;
};

export type PlayerNameErrors = Partial<Record<"tagline" | "accent" | "form", string>>;

export function playerNameFromPlayer(player: Pick<PlayerSummary, "tagline" | "accent">): PlayerNameValues {
  return { tagline: player.tagline ?? "", accent: player.accent ?? null };
}

export function validatePlayerName(values: PlayerNameValues): PlayerNameErrors {
  const errors: PlayerNameErrors = {};
  if (values.tagline.trim().length > LIMITS.playerTagline) {
    errors.tagline = `Keep the line to ${LIMITS.playerTagline} characters.`;
  }
  return errors;
}

export function hasPlayerNameErrors(errors: PlayerNameErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function playerNameRequest(values: PlayerNameValues): Pick<UpdatePlayerRequest, "tagline" | "accent"> {
  const tagline = values.tagline.trim();
  return { tagline: tagline ? tagline : null, accent: values.accent };
}

export function playerNameChanged(values: PlayerNameValues, player: Pick<PlayerSummary, "tagline" | "accent">): boolean {
  const current = playerNameFromPlayer(player);
  return values.tagline.trim() !== current.tagline.trim() || values.accent !== current.accent;
}

const OWN_FIELDS = ["tagline", "accent"] as const;

export function mapPlayerNameErrors(fields: Record<string, string> | undefined): PlayerNameErrors {
  const errors: PlayerNameErrors = {};
  for (const [path, message] of Object.entries(fields ?? {})) {
    const root = rootFieldPath(path);
    if ((OWN_FIELDS as readonly string[]).includes(root)) {
      if (!errors[root as (typeof OWN_FIELDS)[number]]) errors[root as (typeof OWN_FIELDS)[number]] = message;
    } else if (!errors.form) {
      errors.form = message;
    }
  }
  return errors;
}

/** The accent a player's page wears: their own, else the pod's. */
export function playerAccent(player: Pick<PlayerSummary, "accent">, skin: PodSkin): PodAccent {
  return resolveAccent(player.accent, skin.accent);
}
