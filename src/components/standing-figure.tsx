import { PixelRows } from "@/components/pixel-picture";
import { playerFigureRows, playerPictureKey } from "@/lib/pixel/face";
import type { PlayerSummary, PodAccent } from "@shared/api";

/**
 * A player's character standing, from the banner, at the pixel (32 by 48). A
 * name nobody has claimed stands as the blank slate: a still shadow with a
 * question mark floating above it in the accent. The figure is decoration
 * beside the name and is hidden from screen readers.
 */
export function StandingFigure({ player, accent, className }: { player: Pick<PlayerSummary, "card">; accent: PodAccent; className?: string }) {
  return <PixelRows rows={playerFigureRows(player, accent)} cacheKey={playerPictureKey(player, accent)} className={className} />;
}
