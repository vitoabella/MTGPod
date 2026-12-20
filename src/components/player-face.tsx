import { PixelRows } from "@/components/pixel-picture";
import { playerPictureKey, playerPortraitRows } from "@/lib/pixel/face";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent } from "@shared/api";

type PlayerFaceProps = {
  /** Whose face: the character of the account that claimed the name, or the blank slate. */
  player: Pick<PlayerSummary, "card">;
  /** The accent the portrait wears: the player's own, or the pod's. */
  accent: PodAccent;
  /** True sets the winner's crown on the character's head. */
  crowned?: boolean;
  className?: string;
};

/**
 * A player's portrait: their character from the banner, from the shoulders
 * up, at the pixel (32px square). It is cut from the same figure, so a face
 * and the figure it belongs to always match. A name nobody has claimed shows
 * the blank slate, a silhouette with a question mark. The face stands beside
 * the name and is hidden from screen readers.
 */
export function PlayerFace({ player, accent, crowned = false, className }: PlayerFaceProps) {
  return (
    <PixelRows
      rows={playerPortraitRows(player, accent, { crowned })}
      cacheKey={playerPictureKey(player, accent, crowned)}
      className={cn("shrink-0", className)}
    />
  );
}
