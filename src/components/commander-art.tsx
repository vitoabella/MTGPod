import { useState, type ReactNode } from "react";

import { Glyph } from "@/components/pixel-glyph";
import { frameFor, frameStyle } from "@/lib/pixel/frame";
import { PALETTE } from "@/lib/pixel/palette";
import { PIXEL } from "@/lib/pixel/scale";
import { cn } from "@/lib/utils";
import type { CommanderCard } from "@shared/api";

/** The size of the art Scryfall serves: a crop of the card's art alone. */
export const ART_WIDTH = 626;
export const ART_HEIGHT = 457;

/**
 * The height of an art box `width` pixels wide, in whole pixels of the pixel
 * grid, so the frame around it lands on whole cells.
 */
export function artBoxHeight(width: number): number {
  return Math.max(2 * PIXEL, Math.round((width * ART_HEIGHT) / ART_WIDTH / PIXEL) * PIXEL);
}

/** A width rounded down to a whole number of pixels, so a frame's edges land on cells. */
export function evenPixels(width: number): number {
  return Math.max(2 * PIXEL, Math.floor(width / PIXEL) * PIXEL);
}

type CommanderArtProps = {
  card: CommanderCard;
  /** The art box's width in CSS pixels. Its height follows the art's own shape. */
  artWidth: number;
  className?: string;
  /** What stands in the art box in place of the picture. */
  children?: ReactNode;
};

/** The four corners of the groove, each with one cell of the frame set into it. */
function Notches() {
  return (
    <>
      <span aria-hidden="true" className="pixel-frame__notch" style={{ top: -PIXEL, left: -PIXEL }} />
      <span aria-hidden="true" className="pixel-frame__notch" style={{ top: -PIXEL, right: -PIXEL }} />
      <span aria-hidden="true" className="pixel-frame__notch" style={{ bottom: -PIXEL, left: -PIXEL }} />
      <span aria-hidden="true" className="pixel-frame__notch" style={{ bottom: -PIXEL, right: -PIXEL }} />
    </>
  );
}

/**
 * A commander's art in a pixel frame, the way a Magic card shows its art: the
 * frame takes the commander's color identity, with a lit edge along the top
 * and the left and a shaded one along the bottom and the right, and the art
 * sits in a window with cut corners. Nothing is drawn over the picture and
 * the picture is never cropped: it is Scryfall's own crop of the art, shown
 * whole at its own shape.
 *
 * Until the art has been fetched, or when a card has none, the window holds
 * the whole card's small picture instead, and a card with no picture at all
 * holds a glyph.
 */
export function CommanderArt({ card, artWidth, className, children }: CommanderArtProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const height = artBoxHeight(artWidth);
  const frame = frameFor(card.colorIdentity);
  const art = failed === card.artUrl ? null : card.artUrl;
  const picture = failed === card.imageUrl ? null : card.imageUrl;

  return (
    <span className={cn("pixel-frame inline-block max-w-full", className)} style={frameStyle(frame)}>
      <span className="pixel-frame__window flex items-center justify-center" style={{ width: artWidth + 2 * PIXEL, height: height + 2 * PIXEL }}>
        <Notches />
        {children ?? (art ? (
          <img
            src={art}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(card.artUrl)}
            style={{ width: artWidth, height }}
            className="block"
          />
        ) : picture ? (
          // The whole card, at the height of the art box, on the dark window.
          <img
            src={picture}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailed(card.imageUrl)}
            style={{ height }}
            className="block w-auto"
          />
        ) : (
          <Glyph name="the-99" stamp={PALETTE.ether} />
        ))}
      </span>
    </span>
  );
}
