/**
 * Reading a mana cost written as "{2}{W}{B}": the parts a page can draw as
 * symbols, and the ones it should leave as plain text.
 */
import type { ManaColor } from "@shared/api";

export type ManaCostPart =
  | { kind: "symbol"; color: ManaColor | "C"; text: string }
  | { kind: "text"; text: string };

const MANA_COLORS: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

function isManaColor(token: string): token is ManaColor {
  return (MANA_COLORS as readonly string[]).includes(token);
}

/**
 * A cost becomes its symbols and plain pieces in order. A whole number is
 * generic mana and prints as itself; colorless and the five colors become
 * symbols; hybrids, X and anything else stay plain text in the same style.
 */
export function readManaCost(cost: string | null | undefined): ManaCostPart[] {
  if (!cost) return [];
  const parts: ManaCostPart[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(cost)) !== null) {
    if (match.index > last) {
      const text = cost.slice(last, match.index).trim();
      if (text) parts.push({ kind: "text", text });
    }
    const token = (match[1] ?? "").toUpperCase();
    if (token) {
      if (/^\d+$/.test(token)) parts.push({ kind: "text", text: token });
      else if (token === "C") parts.push({ kind: "symbol", color: "C", text: token });
      else if (isManaColor(token)) parts.push({ kind: "symbol", color: token, text: token });
      else parts.push({ kind: "text", text: token });
    }
    last = match.index + match[0].length;
  }

  const tail = cost.slice(last).trim();
  if (tail) parts.push({ kind: "text", text: tail });
  return parts;
}

/** The plain text a screen reader gets for a cost. */
export function manaCostLabel(cost: string | null | undefined): string {
  const parts = readManaCost(cost);
  if (parts.length === 0) return "";
  return parts
    .map((part) => {
      if (part.kind === "symbol") return `${part.color} mana`;
      return /^\d+$/.test(part.text) ? `${part.text} generic` : part.text;
    })
    .join(" ");
}
