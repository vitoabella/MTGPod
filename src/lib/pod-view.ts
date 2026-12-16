/**
 * Small pure helpers that turn API records into what the cabinet screens draw.
 * Keeping them here (rather than inside components) keeps the page easy to test.
 */
import type { CommanderCard, GameRecord, ManaColor, PlayerSummary } from "@shared/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

const SLUG = /^[A-Za-z0-9_-]{3,128}$/;
const POD_PATH = /(?:^|\/)p\/([^/?#\s]+)\/?$/;

/** `Dec 14` from `2026-12-14`. */
export function formatGameDate(isoDate: string): string {
  const [, month, day] = isoDate.split("-").map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? "Jan";
  return `${name} ${day ?? 1}`;
}

/** Up to three letters for the initials chip: word initials, or the first letters of one name. */
export function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "—";
  if (words.length > 1) {
    return words
      .slice(0, 3)
      .map((word) => word[0] ?? "")
      .join("")
      .toUpperCase();
  }
  return (words[0] ?? "").slice(0, 3).toUpperCase();
}

/** A player's color identity comes from the commander they usually play. */
export function colorsForPlayer(player: PlayerSummary): ManaColor[] {
  return player.commander?.colorIdentity ?? [];
}

export function colorsForCommander(commander: CommanderCard | null | undefined): ManaColor[] {
  return commander?.colorIdentity ?? [];
}

/** The newest games first, with recording time breaking same-day ties. */
export function sortGamesNewestFirst(games: readonly GameRecord[]): GameRecord[] {
  return [...games].sort(
    (first, second) =>
      second.playedOn.localeCompare(first.playedOn) || second.createdAt.localeCompare(first.createdAt),
  );
}

/** The commander a player used in a game, or their usual one when the game has no seat. */
export function seatCommander(game: GameRecord, playerId: string): CommanderCard | null {
  return game.table.find((seat) => seat.playerId === playerId)?.commander ?? null;
}

/** `Alex, Sam · 4 games` style names for a set of player ids. */
export function playerNames(players: readonly PlayerSummary[], ids: readonly string[]): string[] {
  return ids.flatMap((id) => {
    const player = players.find((candidate) => candidate.id === id);
    return player ? [player.name] : [];
  });
}

/** A pod link, a pod address, or a bare slug, as the slug to open. */
export function parsePodReference(input: string): string | null {
  const text = input.trim();
  if (!text) return null;

  const withoutHash = text.split("#")[0] ?? "";
  const withoutQuery = withoutHash.split("?")[0] ?? "";
  if (!withoutQuery) return null;

  const match = POD_PATH.exec(withoutQuery);
  if (match?.[1]) return decodeSlug(match[1]);

  // A bare address such as "k7m2q9xtp4bn". Anything with a path must use /p/.
  if (!withoutQuery.includes("/") && !withoutQuery.includes(".") && SLUG.test(withoutQuery)) {
    return withoutQuery;
  }
  return null;
}

function decodeSlug(raw: string): string | null {
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  return SLUG.test(slug) ? slug : null;
}

/** Today as a local YYYY-MM-DD, which is what a date input expects. */
export function todayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** The one-sidedness score in plain words, from a close game to a total blowout. */
export const ONE_SIDEDNESS_LABELS: Record<number, string> = {
  1: "Close game",
  2: "Mostly even",
  3: "Clear win",
  4: "Runaway",
  5: "Total blowout",
};

export function oneSidednessLabel(value: number | null | undefined): string | null {
  if (typeof value !== "number") return null;
  return ONE_SIDEDNESS_LABELS[value] ?? null;
}

/** `/p/<slug>` for links inside the app. */
export function podPath(slug: string): string {
  return `/p/${encodeURIComponent(slug)}`;
}
