/**
 * The frames a card's picture sits in, drawn the way a Magic card's frame
 * follows its colors: one color takes that color's frame, more than one take
 * gold, and none take the gray of an artifact.
 *
 * A frame has three steps of one color: a light one for the top and the left
 * edge, the color itself, and a dark one for the bottom and the right edge.
 * All three come from the palette, like every other pixel the app draws.
 */

import type { ManaColor } from "@shared/api";

import { PALETTE } from "./palette";

export type FrameSteps = {
  /** The lit edge: the top and the left. */
  light: string;
  /** The frame itself. */
  mid: string;
  /** The shaded edge: the bottom and the right. */
  dark: string;
};

const FRAMES: Record<"W" | "U" | "B" | "R" | "G", FrameSteps> = {
  W: { light: PALETTE.white, mid: PALETTE.manaW, dark: PALETTE.soft },
  U: { light: PALETTE.skyBlue, mid: PALETTE.manaU, dark: PALETTE.blueDark },
  // Black is lifted the way the black accent is: a dark gray frame with a
  // strong lit edge, so it can be seen on the cabinet's black.
  B: { light: PALETTE.stone, mid: PALETTE.cell, dark: PALETTE.black },
  R: { light: PALETTE.flame, mid: PALETTE.manaR, dark: PALETTE.redDark },
  G: { light: PALETTE.mint, mid: PALETTE.manaG, dark: PALETTE.greenDark },
};

/** The frame of a card of more than one color: gold. */
export const GOLD_FRAME: FrameSteps = { light: PALETTE.sun, mid: PALETTE.gold, dark: PALETTE.goldDark };

/** The frame of a card of no color: the gray of an artifact. */
export const COLORLESS_FRAME: FrameSteps = { light: PALETTE.metal, mid: PALETTE.metalDark, dark: PALETTE.stone };

/** The frame a commander's art is shown in, from its color identity. */
export function frameFor(colors: readonly ManaColor[]): FrameSteps {
  if (colors.length === 0) return COLORLESS_FRAME;
  if (colors.length > 1) return GOLD_FRAME;
  return FRAMES[colors[0]!];
}

/** The style variables a pixel frame reads its three steps from. */
export function frameStyle(frame: FrameSteps): Record<string, string> {
  return {
    "--frame-light": frame.light,
    "--frame": frame.mid,
    "--frame-dark": frame.dark,
  };
}

/** The relative luminance of a color written as #rrggbb. */
export function luminance(color: string): number {
  const hex = color.trim().replace(/^#/, "");
  if (hex.length !== 6) return 0;
  const channel = (start: number): number => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/**
 * The ink that reads on a ground of the palette: the cabinet's own ink on a
 * light ground, and the palette's white on a dark one. Either clears 4.5:1
 * on every step of every frame.
 */
export function inkOn(ground: string): string {
  return luminance(ground) >= 0.185 ? PALETTE.ink : PALETTE.white;
}
