/**
 * Small pure helpers that turn API records into what the cabinet screens draw.
 * Keeping them here (rather than inside components) keeps the page easy to test.
 */
import type { CommanderCard, GameRecord, ManaColor, PlayerSummary } from "@shared/api";
import { podNameForStorage, podNameFromPath, podNamePath, podNameProblem } from "@shared/pod-name";

import { readInviteToken, readOwnerToken } from "@/lib/owner-key";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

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

/** What a visitor asked to open: a pod, by its name, and the key its link may have carried. */
export type PodReference = {
  /** The pod's name as it is kept: trimmed, its spaces as underscores, in the casing it was typed. */
  name: string;
  /** The owner key from a pasted owner link, or null when nothing of the kind was typed. */
  ownerToken: string | null;
  /** The key from a pasted invite link, or null when nothing of the kind was typed. */
  inviteToken: string | null;
};

/**
 * What a visitor typed into "Open a pod", or null when it is not a pod. The
 * bar takes the pod's name on its own (`Vitos_Pod#Best`, typed with spaces or
 * underscores, in any casing), its address (`/Vitos_Pod%23Best`, or any of
 * the pod's pages), a link to it with or without the site's name, and one of
 * the pod's own links, whose key is handed back separately so it is kept
 * before the page changes. The pod's own `#` is encoded in an address, so it
 * never meets the `#owner=` or `#invite=` that starts a link's fragment.
 */
export function parsePodReference(input: string): PodReference | null {
  const text = input.trim();
  if (!text) return null;

  const ownerAt = text.lastIndexOf("#owner=");
  const inviteAt = text.lastIndexOf("#invite=");
  const keyAt = ownerAt === -1 ? inviteAt : inviteAt === -1 ? ownerAt : Math.max(ownerAt, inviteAt);
  const fragment = keyAt === -1 ? "" : text.slice(keyAt);
  const address = (keyAt === -1 ? text : text.slice(0, keyAt)).trim();
  if (!address) return null;

  let name: string | null;
  if (address.includes("/")) {
    // A link or an address: the first segment of its path is the pod's name.
    // A link without its scheme, such as "mtgpod.example/Vitos_Pod%23Best",
    // loses everything up to its first slash first.
    const path = address.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, "").replace(/^[^/]*\//, "/");
    name = podNameFromPath(path);
  } else {
    // The name on its own: a space is kept as an underscore, as it is when a pod is named.
    const kept = podNameForStorage(address);
    name = kept !== null && podNameProblem(kept) === undefined ? kept : null;
  }
  return name
    ? { name, ownerToken: readOwnerToken(fragment), inviteToken: readInviteToken(fragment) }
    : null;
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

/** The pod's address inside the app, `/<pod name>`, for links: the name is encoded whole, so its `#` never starts a fragment. */
export function podPath(name: string): string {
  return podNamePath(name);
}
