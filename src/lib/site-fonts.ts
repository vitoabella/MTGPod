/**
 * How an uploaded font reaches every page. The bytes have their own address
 * on the API; what a page needs is a style rule that gives the file a family
 * name, and the page's font variable pointing at that name first. The app's
 * own font stays next in line, so a character the uploaded font lacks still
 * has a face, and a file that fails to load changes nothing.
 */
import { API, type SiteFont } from "@shared/api";
import { FONT_FORMAT_HINTS, FONT_SLOTS, OWN_FONTS, SITE_FONT_FAMILIES, type FontSlot } from "@shared/site";

/** The page's font variable for a slot, as index.css names it. */
export function fontVariable(slot: FontSlot): string {
  return `--font-${slot}`;
}

/**
 * The value of a font variable: the uploaded family first when the slot has
 * one, then the app's own font, then the system's monospace.
 */
export function fontFamily(slot: FontSlot, uploaded: boolean): string {
  const own = `"${OWN_FONTS[slot].family}", ui-monospace, monospace`;
  return uploaded ? `"${SITE_FONT_FAMILIES[slot]}", ${own}` : own;
}

/**
 * The style rules that give each uploaded font its family name. A font is
 * declared at its normal weight only, so a font with no bold of its own
 * gets a synthetic one for the labels instead of none.
 */
export function fontFaceCss(fonts: readonly SiteFont[]): string {
  return fonts
    .map(
      (font) =>
        [
          "@font-face {",
          `  font-family: "${SITE_FONT_FAMILIES[font.slot]}";`,
          `  src: url("${API.siteFont(font.slot, font.id)}") format("${FONT_FORMAT_HINTS[font.format]}");`,
          "  font-style: normal;",
          "  font-weight: 400;",
          "  font-display: swap;",
          "}",
        ].join("\n"),
    )
    .join("\n");
}

/** The id of the style element that holds the rules. */
export const SITE_FONTS_STYLE_ID = "site-fonts";

/** Puts the uploaded fonts on the page: their rules in one style element, and each font variable set or cleared. */
export function applySiteFonts(fonts: readonly SiteFont[]): void {
  if (typeof document === "undefined") return;

  let style = document.getElementById(SITE_FONTS_STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = SITE_FONTS_STYLE_ID;
    document.head.append(style);
  }
  style.textContent = fontFaceCss(fonts);

  const root = document.documentElement;
  for (const slot of FONT_SLOTS) {
    if (fonts.some((font) => font.slot === slot)) {
      root.style.setProperty(fontVariable(slot), fontFamily(slot, true));
    } else {
      root.style.removeProperty(fontVariable(slot));
    }
  }
}

/** The size of a file in words: "12 KB", "1.4 MB". */
export function fileSizeWords(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes / 104_857.6) / 10} MB`;
}
