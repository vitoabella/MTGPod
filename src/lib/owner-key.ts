/**
 * The owner key makes a browser the pod's owner. It lives in one place only:
 * this browser's localStorage, under a key that names the pod. It is written
 * once from the owner link's fragment, then the fragment is removed from the
 * address bar so the key does not sit in history or get copied by accident.
 * Requests carry it in the `x-owner-key` header (see `lib/api.ts`).
 */

const STORAGE_PREFIX = "mtgpod.owner.";
const HASH_PREFIX = "#owner=";
const SLUG_IN_PATH = /^\/p\/([^/]+)\/?$/;

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function ownerStorageKey(slug: string): string {
  return `${STORAGE_PREFIX}${slug}`;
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

/** The stored owner key for a pod, or null when this browser is not the owner. */
export function readOwnerKey(slug: string, storage: StorageLike | null = browserStorage()): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(ownerStorageKey(slug));
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

/** Store an owner key. Returns false when storage refused the write. */
export function saveOwnerKey(
  slug: string,
  token: string,
  storage: StorageLike | null = browserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ownerStorageKey(slug), token);
    return true;
  } catch {
    return false;
  }
}

export function forgetOwnerKey(slug: string, storage: StorageLike | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(ownerStorageKey(slug));
  } catch {
    // Nothing to do: the key was never readable.
  }
}

/** A token from a URL fragment, or null when the fragment is not an owner key. */
export function readOwnerToken(hash: string): string | null {
  if (!hash.startsWith(HASH_PREFIX)) return null;
  let token: string;
  try {
    token = decodeURIComponent(hash.slice(HASH_PREFIX.length));
  } catch {
    return null;
  }
  token = token.trim();
  if (!token || token.length > 1024 || /\s/.test(token)) return null;
  return token;
}

/** The pod slug a path points at, such as `/p/k7m2q9xtp4bn`. */
export function slugFromPath(pathname: string): string | null {
  const match = SLUG_IN_PATH.exec(pathname);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** The full owner link, rebuilt from the stored key. */
export function ownerLink(slug: string, token: string, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return `${base}/p/${encodeURIComponent(slug)}${HASH_PREFIX}${encodeURIComponent(token)}`;
}

type AdoptOptions = {
  slug: string;
  hash: string;
  pathname: string;
  search: string;
  storage?: StorageLike | null;
  replaceState?: (data: unknown, unused: string, url: string) => void;
};

/**
 * Store the key from an owner-link fragment and remove the fragment from the
 * address bar. Returns true when there was a key to take.
 */
export function adoptOwnerToken({
  slug,
  hash,
  pathname,
  search,
  storage = browserStorage(),
  replaceState,
}: AdoptOptions): boolean {
  const token = readOwnerToken(hash);
  if (!token) return false;
  saveOwnerKey(slug, token, storage);
  const replace =
    replaceState ?? (typeof window === "undefined" ? undefined : window.history.replaceState.bind(window.history));
  replace?.(null, "", `${pathname}${search}`);
  return true;
}

/**
 * Run at boot, before React routes anything: if the browser is opening an owner
 * link, keep the key and strip the fragment from the visible address.
 */
export function adoptOwnerKeyFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const slug = slugFromPath(window.location.pathname);
  if (!slug) return null;
  const adopted = adoptOwnerToken({
    slug,
    hash: window.location.hash,
    pathname: window.location.pathname,
    search: window.location.search,
    replaceState: (data, unused, url) => window.history.replaceState(data, unused, url),
  });
  if (!adopted) return null;
  return readOwnerKey(slug);
}
