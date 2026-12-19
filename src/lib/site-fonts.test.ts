import { describe, expect, it } from "vitest";

import type { SiteFont } from "@shared/api";

import { fontFamily, fileSizeWords, fontFaceCss, fontVariable } from "./site-fonts";

const display: SiteFont = {
  slot: "display",
  format: "woff2",
  fileName: "Score.woff2",
  bytes: 12_288,
  uploadedAt: "2026-12-19T10:00:00.000Z",
  id: "1797712800000",
};

describe("the fonts of a page", () => {
  it("names the app's own font first until a slot has an uploaded one, and keeps it next in line", () => {
    expect(fontVariable("display")).toBe("--font-display");
    expect(fontVariable("body")).toBe("--font-body");
    expect(fontFamily("display", false)).toBe('"Jersey 15", ui-monospace, monospace');
    expect(fontFamily("display", true)).toBe('"Site Display", "Jersey 15", ui-monospace, monospace');
    expect(fontFamily("body", true)).toBe('"Site Body", "Pixelify Sans", ui-monospace, monospace');
  });

  it("gives an uploaded font its family from a file address that carries the font's id", () => {
    const css = fontFaceCss([display]);

    expect(css).toContain('font-family: "Site Display";');
    expect(css).toContain('src: url("/api/site/fonts/display?v=1797712800000") format("woff2");');
    // The normal weight only, so a font with no bold gets a synthetic one.
    expect(css).toContain("font-weight: 400;");
    expect(css).toContain("font-display: swap;");
    expect(fontFaceCss([])).toBe("");
  });

  it("speaks of a file's size in the unit that fits it", () => {
    expect(fileSizeWords(512)).toBe("512 B");
    expect(fileSizeWords(12_288)).toBe("12 KB");
    expect(fileSizeWords(1_572_864)).toBe("1.5 MB");
  });
});
