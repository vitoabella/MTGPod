/**
 * A pod has two keys, and each makes a browser something different. The
 * owner key owns the pod: whoever holds it may record games and manage it.
 * The invite link's key, the one link a pod's creator sends to the people
 * they play with, only lets its holder record games and claim a roster name.
 *
 * Each key lives in one place only: this browser's localStorage, under a key
 * that names the pod by its name. A key is written once from its link's
 * fragment (`#owner=` or `#invite=`), then the fragment is removed from the
 * address bar so the key does not sit in history or get copied by accident.
 * Requests carry whichever key the browser holds in the `x-owner-key` header
 * (see `lib/api.ts`), and the API decides which of the two it is.
 */
import { normalizePodName, podNameFromPath, podNamePath } from "@shared/pod-name";

const STORAGE_PREFIX = "mtgpod.owner.";
const INVITE_STORAGE_PREFIX = "mtgpod.invite.";
const HASH_PREFIX = "#owner=";
const INVITE_HASH_PREFIX = "#invite=";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * The storage key of a pod's owner key. The name is kept in lower case, so
 * the same pod is the same key whatever casing its address was opened in.
 */
export function ownerStorageKey(name: string): string {
  return `${STORAGE_PREFIX}${normalizePodName(name)}`;
}

/** The storage key of the key a pod's invite link carried, kept apart from the owner key. */
export function inviteStorageKey(name: string): string {
  return `${INVITE_STORAGE_PREFIX}${normalizePodName(name)}`;
}

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private modes and blocked storage throw on access.
    return null;
  }
}

function readStored(storageKey: string, storage: StorageLike | null): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(storageKey);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

function writeStored(storageKey: string, token: string, storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    storage.setItem(storageKey, token);
    return true;
  } catch {
    return false;
  }
}

function removeStored(storageKey: string, storage: StorageLike | null): void {
  if (!storage) return;
  try {
    storage.removeItem(storageKey);
  } catch {
    // Nothing to do: the key was never readable.
  }
}

/** The stored owner key for a pod, or null when this browser is not the owner. */
export function readOwnerKey(name: string, storage: StorageLike | null = browserStorage()): string | null {
  return readStored(ownerStorageKey(name), storage);
}

/** Store an owner key. Returns false when storage refused the write. */
export function saveOwnerKey(name: string, token: string, storage: StorageLike | null = browserStorage()): boolean {
  return writeStored(ownerStorageKey(name), token, storage);
}

export function forgetOwnerKey(name: string, storage: StorageLike | null = browserStorage()): void {
  removeStored(ownerStorageKey(name), storage);
}

/** The key a pod's invite link left in this browser, or null when no invite link was opened here. */
export function readInviteKey(name: string, storage: StorageLike | null = browserStorage()): string | null {
  return readStored(inviteStorageKey(name), storage);
}

/** Store the key of an invite link. Returns false when storage refused the write. */
export function saveInviteKey(name: string, token: string, storage: StorageLike | null = browserStorage()): boolean {
  return writeStored(inviteStorageKey(name), token, storage);
}

export function forgetInviteKey(name: string, storage: StorageLike | null = browserStorage()): void {
  removeStored(inviteStorageKey(name), storage);
}

/**
 * The key this browser holds for a pod, to send in the owner header: the
 * owner key when it holds one, and otherwise the key of its invite link. The
 * API tells the two apart. Null when the browser holds neither.
 */
export function readPodKey(name: string, storage: StorageLike | null = browserStorage()): string | null {
  return readOwnerKey(name, storage) ?? readInviteKey(name, storage);
}

/**
 * Carries this browser's keys to a pod's new name, for when the owner renames
 * the pod: each key is kept under the name, so without this the pod would look
 * locked on the very browser that owns it. Nothing happens when the two names
 * are the same, ignoring case.
 */
export function moveOwnerKey(fromName: string, toName: string, storage: StorageLike | null = browserStorage()): void {
  if (normalizePodName(fromName) === normalizePodName(toName)) return;
  const owner = readOwnerKey(fromName, storage);
  if (owner !== null && saveOwnerKey(toName, owner, storage)) forgetOwnerKey(fromName, storage);
  const invite = readInviteKey(fromName, storage);
  if (invite !== null && saveInviteKey(toName, invite, storage)) forgetInviteKey(fromName, storage);
}

/** A key out of a link's fragment: the text after its `#owner=` or `#invite=`, or null for any other fragment. */
function tokenFrom(hash: string, prefix: string): string | null {
  if (!hash.startsWith(prefix)) return null;
  let token: string;
  try {
    token = decodeURIComponent(hash.slice(prefix.length));
  } catch {
    return null;
  }
  token = token.trim();
  if (!token || token.length > 1024 || /\s/.test(token)) return null;
  return token;
}

/** A token from a URL fragment, or null when the fragment is not an owner key. */
export function readOwnerToken(hash: string): string | null {
  return tokenFrom(hash, HASH_PREFIX);
}

/** A token from a URL fragment, or null when the fragment is not an invite link's key. */
export function readInviteToken(hash: string): string | null {
  return tokenFrom(hash, INVITE_HASH_PREFIX);
}

/** The full owner link, rebuilt from the stored key. */
export function ownerLink(name: string, token: string, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return `${base}${podNamePath(name)}${HASH_PREFIX}${encodeURIComponent(token)}`;
}

/** The full invite link, rebuilt from the stored key. */
export function inviteLink(name: string, token: string, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return `${base}${podNamePath(name)}${INVITE_HASH_PREFIX}${encodeURIComponent(token)}`;
}

type AdoptOptions = {
  name: string;
  hash: string;
  pathname: string;
  search: string;
  storage?: StorageLike | null;
  replaceState?: (data: unknown, unused: string, url: string) => void;
};

/**
 * Stores a key from a link's fragment and removes the fragment from the
 * address bar, when the fragment carries a key of the wanted kind. Returns
 * true when a key was taken.
 */
function adoptFromLocation(
  { name, hash, pathname, search, storage = browserStorage(), replaceState }: AdoptOptions,
  kind: "owner" | "invite",
): boolean {
  const token = kind === "owner" ? readOwnerToken(hash) : readInviteToken(hash);
  if (token === null) return false;
  if (kind === "owner") saveOwnerKey(name, token, storage);
  else saveInviteKey(name, token, storage);
  const replace =
    replaceState ?? (typeof window === "undefined" ? undefined : window.history.replaceState.bind(window.history));
  replace?.(null, "", `${pathname}${search}`);
  return true;
}

/**
 * Store the key from an owner-link fragment and remove the fragment from the
 * address bar. Returns true when there was an owner key to take.
 */
export function adoptOwnerToken(options: AdoptOptions): boolean {
  return adoptFromLocation(options, "owner");
}

/**
 * Store the key from an invite link's fragment and remove the fragment from
 * the address bar. Returns true when there was an invite key to take.
 */
export function adoptInviteToken(options: AdoptOptions): boolean {
  return adoptFromLocation(options, "invite");
}

/**
 * Run at boot, before React routes anything: if the browser is opening one of
 * a pod's links, keep its key and strip the fragment from the visible address.
 * Returns the key this browser holds for the pod now, or null.
 */
export function adoptPodKeyFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const name = podNameFromPath(window.location.pathname);
  if (!name) return null;
  const link = {
    name,
    hash: window.location.hash,
    pathname: window.location.pathname,
    search: window.location.search,
    replaceState: (data: unknown, unused: string, url: string) => window.history.replaceState(data, unused, url),
  };
  if (!adoptFromLocation(link, "owner") && !adoptFromLocation(link, "invite")) return null;
  return readPodKey(name);
}
