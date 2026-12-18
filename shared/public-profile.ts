/**
 * An account's public profile: its own page, not attached to any pod. It is
 * reached by the account's two names and shows the same figures the account's
 * claimed names already show on their pods' public pages.
 *
 * The address is built from the display name and the hashtag name, each
 * encoded, so `Vito#the_Powerful` lives at `/u/Vito/the_Powerful`. The API
 * matches the two parts ignoring case, the way account IDs are unique.
 */
import type {
  AccountIdentity,
  PlayerCard,
  PlayerProgress,
  PlayerSummary,
  PodSummary,
  ProfileVisibility,
  StatsVisibility,
} from "./api";
import { splitAccountId } from "./account-name";
import type { PlayerRecord } from "./stats";

/** The first part of a public profile's address. The demo pod's profiles live under its own root. */
export const PUBLIC_PROFILE_ROOT = "/u";

/** The public profile address of an account, for example `/u/Vito/the_Powerful`. */
export function publicProfilePath(
  displayName: string,
  hashtag: string,
  root: string = PUBLIC_PROFILE_ROOT,
): string {
  return `${root}/${encodeURIComponent(displayName)}/${encodeURIComponent(hashtag)}`;
}

/** The two parts of an account ID, or null when it is not shaped like one (or there is none). */
export function publicProfileParts(
  accountId: string | null | undefined,
): { displayName: string; hashtag: string } | null {
  return accountId ? splitAccountId(accountId) : null;
}

/**
 * The public profile address of an account ID, or null for an account that has
 * no ID yet: such an account has no public profile to link to.
 */
export function publicProfilePathForAccountId(accountId: string | null | undefined): string | null {
  const parts = publicProfileParts(accountId);
  return parts ? publicProfilePath(parts.displayName, parts.hashtag) : null;
}

/** The two parts of a public profile address, decoded, or null when the address is not one. */
export function publicProfilePartsFromPath(
  pathname: string,
): { displayName: string; hashtag: string } | null {
  const match = /^\/u\/([^/]+)\/([^/]+)\/?$/.exec(pathname);
  if (!match?.[1] || !match[2]) return null;
  try {
    return { displayName: decodeURIComponent(match[1]), hashtag: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

/**
 * One pod on an account's profile: the pod, the name the account has there,
 * the pod's roster (which draws its banner) and the name's record in the pod.
 */
export type ProfilePod = {
  pod: PodSummary;
  /** The roster name this account claimed in the pod, or null when it only has a role there. */
  player: PlayerSummary | null;
  /** The pod's roster, for drawing the banner. Public, like the pod's standings. */
  players: PlayerSummary[];
  /** The claimed name's record over every season in the pod, or null without a name. */
  record: PlayerRecord | null;
};

/**
 * Everything a public profile page shows about one account. It carries no email and nothing private.
 */
export type PublicProfile = {
  identity: AccountIdentity;
  /** The level, title and lifetime facts: the same figures a claimed name carries. */
  progress: PlayerProgress;
  /** The account's player card: the one it saved, or the default one until it does. */
  card: PlayerCard;
  /** The account's record over every pod it has a name in, counted together. */
  totals: PlayerRecord;
  /**
   * True when this visitor may see the extended stats: the record in each pod.
   * When it is false the API sends no record with the pods, and the page shows
   * the card and the pods alone.
   */
  extendedStats: boolean;
  /**
   * True when the public profile lists the pods the account is in. The account
   * itself always sees them; for everyone else the account may leave them out,
   * and the API then sends no pods.
   */
  podsShown: boolean;
  /** Newest pod first, one entry for each pod the account has a name in. */
  pods: ProfilePod[];
};

/** The visitor reading a public profile: nobody, or a signed-in account and whether it plays in one of the profile's pods. */
export type ProfileViewer = { isSelf: boolean; sharesPod: boolean } | null;

/**
 * Whether the visitor may open an account's public profile. Everyone may
 * until the account says otherwise; then only the account itself and the
 * accounts that play in one of its pods.
 */
export function profileVisibleFor(setting: ProfileVisibility, viewer: ProfileViewer): boolean {
  if (setting === "everyone") return true;
  if (!viewer) return false;
  return viewer.isSelf || viewer.sharesPod;
}

/**
 * Whether the visitor may see an account's extended stats. Everyone may until
 * the account says otherwise; then only the account itself, and, while the
 * choice is `pods`, the accounts that play in one of its pods.
 */
export function extendedStatsVisibleFor(setting: StatsVisibility, viewer: ProfileViewer): boolean {
  if (setting === "everyone") return true;
  if (!viewer) return false;
  if (viewer.isSelf) return true;
  return setting === "pods" && viewer.sharesPod;
}

export type PublicProfileResponse = { profile: PublicProfile };
