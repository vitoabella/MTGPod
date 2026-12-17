/**
 * The pod page's dress: which accent colors the cabinet can wear and the quiet
 * patterns that sit behind it. Pure values, so the choices can be tested and
 * the pages can share one mapping.
 */
import type { CSSProperties } from "react";

import { PALETTE } from "@/lib/pixel/palette";

import {
  DEFAULT_POD_SKIN,
  POD_ACCENTS,
  type PlayerSummary,
  type PodAccent,
  type PodPattern,
  type PodSkin,
  type PodSummary,
} from "@shared/api";

export type AccentAppearance = {
  label: string;
  /** The highlight color itself. Chosen to stay readable on Cabinet Black. */
  color: string;
  /** Text on a filled accent action. */
  ink: string;
  /** A faint accent for borders and quiet marks. */
  soft: string;
  /** The lit edge of a frame in this accent: one palette step lighter. */
  light: string;
  /** The shaded edge of a frame in this accent: one palette step darker. */
  dark: string;
};

export const ACCENT_APPEARANCE: Record<PodAccent, AccentAppearance> = {
  gold: {
    label: "Gold",
    color: "#f2c14e",
    ink: "#160c09",
    soft: "rgb(242 193 78 / 0.35)",
    light: PALETTE.sun,
    dark: PALETTE.goldDark,
  },
  white: {
    label: "White",
    color: "#f4efdc",
    ink: "#160c09",
    soft: "rgb(244 239 220 / 0.35)",
    light: PALETTE.white,
    dark: PALETTE.soft,
  },
  blue: {
    label: "Blue",
    color: "#6ab7ff",
    ink: "#071018",
    soft: "rgb(106 183 255 / 0.38)",
    light: PALETTE.ice,
    dark: PALETTE.blueDark,
  },
  black: {
    label: "Black",
    color: "#c2b2ea",
    ink: "#140f1c",
    soft: "rgb(194 178 234 / 0.38)",
    light: PALETTE.lilac,
    dark: PALETTE.lavenderDark,
  },
  red: {
    label: "Red",
    color: "#ff7566",
    ink: "#1b0906",
    soft: "rgb(255 117 102 / 0.38)",
    light: PALETTE.blush,
    dark: PALETTE.redDark,
  },
  green: {
    label: "Green",
    color: "#72d18e",
    ink: "#07150b",
    soft: "rgb(114 209 142 / 0.38)",
    light: PALETTE.leafLight,
    dark: PALETTE.greenDark,
  },
};

export const PATTERN_LABELS: Record<PodPattern, string> = {
  grid: "Grid",
  scanlines: "Scanlines",
  stars: "Stars",
  plain: "No pattern",
};

/** The accent as Tailwind classes, for the screens that share it. */
export const ACCENT_TEXT = "text-[var(--pod-accent)]";
export const ACCENT_BORDER = "border-[var(--pod-accent)]";
export const ACCENT_BG = "bg-[var(--pod-accent)]";
export const ACCENT_INK = "text-[var(--pod-accent-ink)]";

export type SkinStyle = CSSProperties & {
  "--pod-accent": string;
  "--pod-accent-ink": string;
  "--pod-accent-soft": string;
  "--pod-accent-light": string;
  "--pod-accent-dark": string;
};

/** The pod's actual skin, with the default standing in for an older API record. */
export function podSkinOf(pod: Pick<PodSummary, "skin"> | null | undefined): PodSkin {
  return {
    accent: pod?.skin?.accent ?? DEFAULT_POD_SKIN.accent,
    pattern: pod?.skin?.pattern ?? DEFAULT_POD_SKIN.pattern,
  };
}

/** A player's chosen accent, or the pod's when they have not chosen one. */
export function resolveAccent(accent: PodAccent | null | undefined, podAccent: PodAccent): PodAccent {
  return accent ?? podAccent;
}

export function accentStyle(accent: PodAccent): SkinStyle {
  const look = ACCENT_APPEARANCE[accent];
  return {
    "--pod-accent": look.color,
    "--pod-accent-ink": look.ink,
    "--pod-accent-soft": look.soft,
    "--pod-accent-light": look.light,
    "--pod-accent-dark": look.dark,
    colorScheme: "dark",
  };
}

/** The pattern alone, for a small preview or the page surface. */
export function patternStyle(pattern: PodPattern): CSSProperties {
  switch (pattern) {
    case "grid":
      return {
        backgroundImage:
          "linear-gradient(to right, color-mix(in srgb, var(--pod-accent) 10%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--pod-accent) 10%, transparent) 1px, transparent 1px)",
        backgroundSize: "32px 32px",
        backgroundPosition: "-1px -1px",
      };
    case "scanlines":
      return {
        backgroundImage:
          "repeating-linear-gradient(to bottom, color-mix(in srgb, var(--pod-accent) 8%, transparent) 0, color-mix(in srgb, var(--pod-accent) 8%, transparent) 1px, transparent 1px, transparent 4px)",
      };
    case "stars":
      return {
        backgroundImage:
          "radial-gradient(circle, color-mix(in srgb, var(--pod-accent) 34%, transparent) 1px, transparent 1.3px), radial-gradient(circle, color-mix(in srgb, var(--pod-accent) 20%, transparent) 1px, transparent 1.2px)",
        backgroundSize: "67px 53px, 43px 47px",
        backgroundPosition: "7px 11px, 29px 31px",
      };
    case "plain":
      return { backgroundImage: "none" };
  }
}

/** The accent variables and the chosen background pattern, for a page root. */
export function podSkinStyle(skin: PodSkin): SkinStyle {
  return { ...accentStyle(skin.accent), ...patternStyle(skin.pattern) };
}

/** Every accent in the order the design lists them. */
export function accentChoices(): readonly PodAccent[] {
  return POD_ACCENTS;
}

/** The line a player's page shows under its name, or null when there is none. */
export function playerTagline(player: Pick<PlayerSummary, "tagline">): string | null {
  const line = player.tagline?.trim();
  return line ? line : null;
}
