/**
 * Personal links carry a claim token in the fragment, like an owner link. The
 * token is kept only in this tab's sessionStorage for that one pod and player,
 * the fragment is removed from the address bar, and the token is sent only in
 * the `x-claim-token` header.
 */
import type { StorageLike } from "@/lib/owner-key";

const STORAGE_PREFIX = "mtgpod.claim.";
const HASH_PREFIX = "#claim=";
const PLAYER_PATH = /^\/p\/([^/]+)\/players\/([^/]+)\/?$/;
const CLAIM_PATH = /^\/p\/([^/]+)\/players\/([^/]+)\/claim\/?$/;

export function claimStorageKey(slug: string, playerId: string): string {
  return `${STORAGE_PREFIX}${slug}.${playerId}`;
}

function browserSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function decode(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

export function playerPagePath(slug: string, playerId: string): string {
  return `/p/${encodeURIComponent(slug)}/players/${encodeURIComponent(playerId)}`;
}

export function claimPagePath(slug: string, playerId: string): string {
  return `${playerPagePath(slug, playerId)}/claim`;
}

/** The pod and player a personal-link address points at, and whether it is the claim page. */
export function claimTargetFromPath(pathname: string): {
  slug: string;
  playerId: string;
  onClaimPage: boolean;
} | null {
  const claimMatch = CLAIM_PATH.exec(pathname);
  if (claimMatch?.[1] && claimMatch[2]) {
    const slug = decode(claimMatch[1]);
    const playerId = decode(claimMatch[2]);
    return slug && playerId ? { slug, playerId, onClaimPage: true } : null;
  }

  const playerMatch = PLAYER_PATH.exec(pathname);
  if (playerMatch?.[1] && playerMatch[2]) {
    const slug = decode(playerMatch[1]);
    const playerId = decode(playerMatch[2]);
    return slug && playerId ? { slug, playerId, onClaimPage: false } : null;
  }
  return null;
}

/** A token from a URL fragment, or null when the fragment is not a claim token. */
export function readClaimToken(hash: string): string | null {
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

/** The stored token for one pod's player, or null. */
export function readClaimTokenForPage(
  slug: string,
  playerId: string,
  storage: StorageLike | null = browserSessionStorage(),
): string | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(claimStorageKey(slug, playerId));
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

export function saveClaimToken(
  slug: string,
  playerId: string,
  token: string,
  storage: StorageLike | null = browserSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(claimStorageKey(slug, playerId), token);
    return true;
  } catch {
    return false;
  }
}

export function forgetClaimToken(
  slug: string,
  playerId: string,
  storage: StorageLike | null = browserSessionStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(claimStorageKey(slug, playerId));
  } catch {
    // Nothing to do: the token was never readable.
  }
}

/** The personal link shown once by the pod settings page. */
export function personalClaimLink(slug: string, playerId: string, token: string, origin?: string): string {
  const base = origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return `${base}${playerPagePath(slug, playerId)}${HASH_PREFIX}${encodeURIComponent(token)}`;
}

type AdoptOptions = {
  slug: string;
  playerId: string;
  hash: string;
  pathname: string;
  search: string;
  storage?: StorageLike | null;
  replaceState?: (data: unknown, unused: string, url: string) => void;
};

/** Store the token from a claim fragment and remove the fragment from the address. */
export function adoptClaimToken({
  slug,
  playerId,
  hash,
  pathname,
  search,
  storage = browserSessionStorage(),
  replaceState,
}: AdoptOptions): boolean {
  const token = readClaimToken(hash);
  if (!token) return false;
  // Keep the fragment when this browser refuses to store the token: losing both
  // copies would lose the link.
  if (!saveClaimToken(slug, playerId, token, storage)) return false;
  const replace =
    replaceState ?? (typeof window === "undefined" ? undefined : window.history.replaceState.bind(window.history));
  replace?.(null, "", `${pathname}${search}`);
  return true;
}

/**
 * Run at boot, before React routes anything. A personal link points at the
 * player's page, so the token is kept and the browser is sent on to the claim
 * page; a link already on the claim page just loses its fragment.
 */
export function adoptClaimTokenFromLocation(): {
  slug: string;
  playerId: string;
  redirectTo: string | null;
} | null {
  if (typeof window === "undefined") return null;
  const target = claimTargetFromPath(window.location.pathname);
  if (!target) return null;

  const adopted = adoptClaimToken({
    slug: target.slug,
    playerId: target.playerId,
    hash: window.location.hash,
    pathname: window.location.pathname,
    search: window.location.search,
    replaceState: (data, unused, url) => window.history.replaceState(data, unused, url),
  });
  if (!adopted) return null;

  return {
    slug: target.slug,
    playerId: target.playerId,
    redirectTo: target.onClaimPage ? null : claimPagePath(target.slug, target.playerId),
  };
}
