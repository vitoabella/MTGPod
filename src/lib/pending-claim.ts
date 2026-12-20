/**
 * A name a visitor asked to claim before they had an account. Pressing Claim
 * while signed out sends the visitor to make an account; the name they chose
 * is kept in this tab's sessionStorage, so that when they come back signed in
 * the claim is made for them without asking again.
 */
import { normalizePodName } from "@shared/pod-name";

import type { StorageLike } from "@/lib/owner-key";

const STORAGE_PREFIX = "mtgpod.claim-pending.";

/** The storage key of a pod's pending claim. The pod is named in lower case, as its keys are. */
export function pendingClaimKey(name: string): string {
  return `${STORAGE_PREFIX}${normalizePodName(name)}`;
}

function browserSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** The roster name a visitor of this tab asked to claim in the pod, by player id, or null. */
export function readPendingClaim(name: string, storage: StorageLike | null = browserSessionStorage()): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(pendingClaimKey(name));
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

/** Remember the name a visitor asked to claim. Returns false when storage refused the write. */
export function savePendingClaim(
  name: string,
  playerId: string,
  storage: StorageLike | null = browserSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(pendingClaimKey(name), playerId);
    return true;
  } catch {
    return false;
  }
}

export function clearPendingClaim(name: string, storage: StorageLike | null = browserSessionStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(pendingClaimKey(name));
  } catch {
    // Nothing to do: the note was never readable.
  }
}
