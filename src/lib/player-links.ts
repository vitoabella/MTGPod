/**
 * Where a player's name leads.
 *
 * A name that has been claimed belongs to an account, and the account's page
 * is its public profile: one page for the person over every pod, not a page
 * inside one pod. A name nobody has claimed has no account behind it, so it
 * keeps the pod's own player page, built from that pod's games alone.
 *
 * An account that has no account ID yet (made before IDs existed) has no
 * address to give a public profile, so its name falls back to the pod's page
 * until it chooses one.
 */
import type { PlayerSummary } from "@shared/api";
import {
  publicProfileParts,
  publicProfilePath,
  publicProfilePathForAccountId,
} from "@shared/public-profile";

import { playerPagePath } from "@/lib/claim-token";

/** The public profile address of a player's account, or null for a name nobody claimed. */
export function publicProfilePathForPlayer(
  player: Pick<PlayerSummary, "progress"> | null | undefined,
): string | null {
  return publicProfilePathForAccountId(player?.progress?.accountId ?? null);
}

/** Where a player's name leads from a real pod: the account's profile, or the pod's player page. */
export function playerHrefInPod(
  players: readonly PlayerSummary[],
  podName: string,
  playerId: string,
): string {
  return publicProfilePathForPlayer(players.find((player) => player.id === playerId)) ??
    playerPagePath(podName, playerId);
}

/** The demo pod's copy of a player's public profile, at the matching address under `/demo`. */
export function demoPublicProfilePathForPlayer(
  player: Pick<PlayerSummary, "progress"> | null | undefined,
): string | null {
  const parts = publicProfileParts(player?.progress?.accountId ?? null);
  return parts ? publicProfilePath(parts.displayName, parts.hashtag, "/demo/u") : null;
}

/** Where a player's name leads on the demo pod: its profile, or the demo pod's player page. */
export function demoPlayerHref(
  players: readonly PlayerSummary[],
  playerId: string,
): string {
  return demoPublicProfilePathForPlayer(players.find((player) => player.id === playerId)) ??
    `/demo/players/${encodeURIComponent(playerId)}`;
}
