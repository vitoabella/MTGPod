/** A pod's banner as the web app draws it: who stands in it, and who may change where they stand. */
import type { PlayerSummary, PodAccess, PodSkin } from "@shared/api";

import type { BannerFigure } from "@/lib/banner/banner-scene";
import { playerParts } from "@/lib/pixel/face";
import { playerAccent } from "@/lib/player-page-view";

/** Everyone on a roster as they stand in the pod's banner, in roster order. */
export function podBannerFigures(players: readonly PlayerSummary[], skin: PodSkin): BannerFigure[] {
  return players.map((player) => ({
    name: player.name,
    avatar: playerParts(player),
    accent: playerAccent(player, skin),
  }));
}

/**
 * Whether this visitor may set the pod's banner: an account with a role in
 * the pod or a claimed name there, or whoever holds the owner key.
 */
export function canSetPodBanner(access: Pick<PodAccess, "isOwner" | "role" | "playerId">): boolean {
  return access.isOwner || access.role !== null || access.playerId !== null;
}
