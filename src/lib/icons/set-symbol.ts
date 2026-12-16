import { SET_GLYPHS } from "./set-glyphs";

/**
 * The character a set code lives at in the Keyrune font, or null when the font
 * has no symbol for that code. An unknown code must draw nothing rather than a
 * wrong mark, so callers get null instead of a fallback character.
 */
export function setGlyph(setCode: string | null | undefined): string | null {
  if (!setCode) return null;
  const code = setCode.trim().toLowerCase();
  if (code.length === 0) return null;
  return Object.prototype.hasOwnProperty.call(SET_GLYPHS, code) ? SET_GLYPHS[code] : null;
}
