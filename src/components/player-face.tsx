import { PixelRows } from "@/components/pixel-picture";
import { playerPictureKey, playerPortraitRows } from "@/lib/pixel/face";
import { cn } from "@/lib/utils";
import type { PlayerSummary, PodAccent } from "@shared/api";

type PlayerFaceProps = {
  /** Whose face: the character of the account that claimed the name, or the blank slate. */
  player: Pick<PlayerSummary, "card">;
  /** The accent the portrait wears: the player's own, or the pod's. */
  accent: PodAccent;
  className?: string;
};

/**
 * A player's portrait: their character from the banner, from the shoulders
 * up, at the pixel (32px square). It is cut from the same figure, so a face
 * and the figure it belongs to always match. A name nobody has claimed shows
 * the blank slate, a silhouette with a question mark. The face stands beside
 * the name and is hidden from screen readers.
 */
export function PlayerFace({ player, accent, className }: PlayerFaceProps) {
  return (
    <PixelRows
      rows={playerPortraitRows(player, accent)}
      cacheKey={playerPictureKey(player, accent)}
      className={cn("shrink-0", className)}
    />
  );
}
