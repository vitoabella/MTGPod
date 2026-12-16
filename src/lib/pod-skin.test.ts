import { describe, expect, it } from "vitest";

import {
  ACCENT_APPEARANCE,
  accentStyle,
  patternStyle,
  podSkinOf,
  podSkinStyle,
  playerTagline,
  resolveAccent,
} from "./pod-skin";
import { DEFAULT_POD_SKIN, POD_ACCENTS, POD_PATTERNS } from "@shared/api";

describe("pod accents", () => {
  it("has a readable color, ink and label for every shared accent", () => {
    for (const accent of POD_ACCENTS) {
      const look = ACCENT_APPEARANCE[accent];
      expect(look.label.length).toBeGreaterThan(0);
      expect(look.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(look.ink).toMatch(/^#[0-9a-f]{6}$/i);
      expect(look.soft).toContain("rgb");
    }
  });

  it("keeps every accent distinct", () => {
    const colors = POD_ACCENTS.map((accent) => ACCENT_APPEARANCE[accent].color.toLowerCase());
    expect(new Set(colors).size).toBe(POD_ACCENTS.length);
  });

  it("puts the accent and its ink on the page as variables", () => {
    const style = accentStyle("green");
    expect(style).toMatchObject({
      "--pod-accent": ACCENT_APPEARANCE.green.color,
      "--pod-accent-ink": ACCENT_APPEARANCE.green.ink,
      "--pod-accent-soft": ACCENT_APPEARANCE.green.soft,
    });
  });

  it("takes a player's accent, else the pod's", () => {
    expect(resolveAccent("blue", "green")).toBe("blue");
    expect(resolveAccent(null, "green")).toBe("green");
    expect(resolveAccent(undefined, "gold")).toBe("gold");
  });
});

describe("pod patterns", () => {
  it("draws something for every pattern, and nothing for plain", () => {
    for (const pattern of POD_PATTERNS) {
      const style = patternStyle(pattern);
      if (pattern === "plain") expect(style.backgroundImage).toBe("none");
      else expect(style.backgroundImage).not.toBe("none");
    }
  });

  it("combines the accent and pattern into one page style", () => {
    const style = podSkinStyle({ accent: "red", pattern: "stars" });
    expect(style["--pod-accent"]).toBe(ACCENT_APPEARANCE.red.color);
    expect(style.backgroundImage).toContain("radial-gradient");
  });

  it("falls back to the shared default for an older record", () => {
    expect(podSkinOf(null)).toEqual(DEFAULT_POD_SKIN);
    expect(podSkinOf({ skin: { accent: "blue", pattern: "plain" } })).toEqual({
      accent: "blue",
      pattern: "plain",
    });
  });
});

describe("player page lines", () => {
  it("trims a line and treats an empty one as none", () => {
    expect(playerTagline({ tagline: "  Counters are a love language.  " })).toBe(
      "Counters are a love language.",
    );
    expect(playerTagline({ tagline: null })).toBeNull();
    expect(playerTagline({ tagline: "   " })).toBeNull();
  });
});
