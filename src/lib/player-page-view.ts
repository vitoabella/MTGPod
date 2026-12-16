/** The player page's own rules: its editable line, accent and banner. */
import {
  EMPTY_BANNER,
  LIMITS,
  type BannerCharacter,
  type BannerScene,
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
  /** The banner's scene, or null to follow the lead commander. */
  scene: BannerScene | null;
  /** The player's character, or null for the blank slate. */
  character: BannerCharacter | null;
  /** The showcase commanders, in order, at most `LIMITS.showcaseCommanders`. */
  showcase: CommanderCard[];
};

export type PlayerPageErrors = Partial<
  Record<"tagline" | "accent" | "bannerScene" | "bannerCharacter" | "showcaseCommanderCardIds" | "form", string>
>;

export type DisplayCommanderLine = PlayerCommanderLine & {
  /** True for a commander in the showcase: it stands in the banner and leads the list. */
  showcased: boolean;
};

/** The banner a player carries, with a stand-in for an older answer that has none. */
export function playerBanner(player: Pick<PlayerSummary, "banner">) {
  return player.banner ?? EMPTY_BANNER;
}

export function playerPageFromPlayer(player: PlayerSummary): PlayerPageValues {
  const banner = playerBanner(player);
  return {
    tagline: player.tagline ?? "",
    accent: player.accent ?? null,
    scene: banner.scene,
    character: banner.character,
    showcase: [...banner.commanders],
  };
}

export function validatePlayerPage(values: PlayerPageValues): PlayerPageErrors {
  const errors: PlayerPageErrors = {};
  if (values.tagline.trim().length > LIMITS.playerTagline) {
    errors.tagline = `Keep the line to ${LIMITS.playerTagline} characters.`;
  }
  if (values.showcase.length > LIMITS.showcaseCommanders) {
    errors.showcaseCommanderCardIds = `Show at most ${LIMITS.showcaseCommanders} commanders.`;
  } else if (new Set(values.showcase.map((card) => card.id)).size !== values.showcase.length) {
    errors.showcaseCommanderCardIds = "Show each commander once.";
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
    bannerScene: values.scene,
    bannerCharacter: values.character,
    showcaseCommanderCardIds: values.showcase.map((card) => card.id),
  };
}

function sameShowcase(left: readonly CommanderCard[], right: readonly CommanderCard[]): boolean {
  return left.length === right.length && left.every((card, index) => card.id === right[index]?.id);
}

export function playerPageChanged(values: PlayerPageValues, player: PlayerSummary): boolean {
  const current = playerPageFromPlayer(player);
  return (
    values.tagline.trim() !== current.tagline.trim() ||
    values.accent !== current.accent ||
    values.scene !== current.scene ||
    values.character !== current.character ||
    !sameShowcase(values.showcase, current.showcase)
  );
}

const OWN_FIELDS = ["tagline", "accent", "bannerScene", "bannerCharacter", "showcaseCommanderCardIds"] as const;

export function mapPlayerPageErrors(fields: Record<string, string> | undefined): PlayerPageErrors {
  const errors: PlayerPageErrors = {};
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

/** The accent the player's page wears: their own, else the pod's. */
export function playerAccent(player: Pick<PlayerSummary, "accent">, skin: PodSkin): PodAccent {
  return resolveAccent(player.accent, skin.accent);
}

/**
 * The commanders list with the showcase first, in the player's order. A
 * showcased commander that has not been played still appears, with no wins or
 * games, so the player can show it.
 */
export function commandersWithShowcase(
  lines: readonly PlayerCommanderLine[],
  showcase: readonly CommanderCard[],
): DisplayCommanderLine[] {
  const rest = [...lines];
  const led: DisplayCommanderLine[] = [];
  for (const card of showcase) {
    const index = rest.findIndex((line) => line.commander.id === card.id);
    if (index >= 0) {
      led.push({ ...rest[index], showcased: true });
      rest.splice(index, 1);
    } else {
      led.push({ commander: card, games: 0, wins: 0, showcased: true });
    }
  }
  return [...led, ...rest.map((line) => ({ ...line, showcased: false }))];
}
