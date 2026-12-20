/**
 * NEW marks are per browser and per pod: a game recorded after this browser
 * last marked the pod's games as seen keeps its mark. The mark is a timestamp,
 * not a list of game ids, so games nobody has loaded yet still count as new.
 */
import type { GameRecord } from "@shared/api";
import { normalizePodName } from "@shared/pod-name";

import type { StorageLike } from "@/lib/owner-key";

const STORAGE_PREFIX = "mtgpod.seen.";

/** The storage key of a pod's seen mark. The pod is named in lower case, as the owner key is. */
export function seenStorageKey(name: string): string {
  return `${STORAGE_PREFIX}${normalizePodName(name)}`;
}

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** When this browser last marked the pod's games as seen, as an ISO date-time. */
export function readSeenThrough(name: string, storage: StorageLike | null = browserStorage()): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(seenStorageKey(name));
    if (!value) return null;
    return Number.isNaN(Date.parse(value)) ? null : value;
  } catch {
    return null;
  }
}

/** Remember that every game recorded up to this moment has been seen. */
export function writeSeenThrough(
  name: string,
  moment: Date,
  storage: StorageLike | null = browserStorage(),
): string | null {
  const value = moment.toISOString();
  if (!storage) return value;
  try {
    storage.setItem(seenStorageKey(name), value);
  } catch {
    // A browser that refuses storage just keeps showing marks for this visit.
  }
  return value;
}

/** Carries this browser's seen mark to a pod's new name, for when the owner renames the pod. */
export function moveSeenThrough(fromName: string, toName: string, storage: StorageLike | null = browserStorage()): void {
  if (normalizePodName(fromName) === normalizePodName(toName)) return;
  const seen = readSeenThrough(fromName, storage);
  if (seen === null) return;
  writeSeenThrough(toName, new Date(seen), storage);
  try {
    storage?.removeItem(seenStorageKey(fromName));
  } catch {
    // Nothing to do: the mark was never readable.
  }
}

/** The later of `now` and the newest recording time, so a lagging clock leaves no mark behind. */
export function seenThroughMoment(games: readonly GameRecord[], now: Date = new Date()): Date {
  let latest = now.getTime();
  for (const game of games) {
    const recorded = Date.parse(game.createdAt);
    if (Number.isFinite(recorded) && recorded > latest) latest = recorded;
  }
  return new Date(latest);
}

export function isGameUnseen(game: GameRecord, seenThrough: string | null): boolean {
  if (!seenThrough) return false;
  const recorded = Date.parse(game.createdAt);
  const seen = Date.parse(seenThrough);
  if (!Number.isFinite(recorded) || !Number.isFinite(seen)) return false;
  return recorded > seen;
}

/**
 * First visit to a pod: treat what is on screen now as already seen, so a long
 * history does not arrive covered in NEW tags. Later games earn their mark.
 */
export function firstVisitBaseline(games: readonly GameRecord[], now: Date = new Date()): Date {
  const newest = games.reduce((latest, game) => {
    const recorded = Date.parse(game.createdAt);
    return Number.isFinite(recorded) && recorded > latest ? recorded : latest;
  }, 0);
  return new Date(Math.max(newest, now.getTime()));
}
