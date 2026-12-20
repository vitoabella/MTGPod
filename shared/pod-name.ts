/**
 * A pod's name, which is also its address.
 *
 * A pod's name has the shape of an account's ID (shared/account-name.ts): a
 * display name, a `#`, and a hashtag name, for example `Vitos_Pod#Best`. The
 * name is unique over the whole site, ignoring case, and it is the pod's
 * address: `/Vitos_Pod%23Best`. The `#` is written as `%23` there, because a
 * bare `#` in an address starts its fragment.
 *
 * Only letters, digits, hyphens and underscores may stand on either side of
 * the `#`. A space typed in either half is kept as an underscore, so
 * `Vitos Pod#Best` and `Vitos_Pod#Best` are one name. Nothing else is
 * allowed: no other marks, no second `#`, no tab or line break.
 *
 * The web app and the API share this file, so a visitor gets the same answer
 * before the request as the API gives when it arrives.
 */

/** Longest display half of a pod's name. The shortest is 1. */
export const POD_DISPLAY_NAME_MAX = 60;

/** Longest hashtag half of a pod's name. The shortest is 1. */
export const POD_HASHTAG_MAX = 20;

/** A whole pod name: both halves and the `#` between them. */
export const POD_NAME_MAX = POD_DISPLAY_NAME_MAX + 1 + POD_HASHTAG_MAX;

/** Letters, digits, a hyphen or an underscore: all a half of a name may hold. */
const HALF = /^[A-Za-z0-9_-]+$/;

const NAME_EXAMPLE = "Vitos_Pod#Best";

/**
 * The two halves of a typed pod name, or null when it is not shaped like
 * one: no `#`, or an empty half. The hashtag half holds no `#`, so the last
 * one separates the two halves.
 */
export function splitPodName(value: string): { displayName: string; hashtag: string } | null {
  const name = value.trim();
  const at = name.lastIndexOf("#");
  if (at <= 0 || at === name.length - 1) return null;
  const displayName = name.slice(0, at).trim();
  const hashtag = name.slice(at + 1).trim();
  if (displayName.length === 0 || hashtag.length === 0) return null;
  return { displayName, hashtag };
}

/**
 * One half of a name as it is kept. A person may type a space, but a space
 * cannot stand in an address, so each run of whitespace is kept as one
 * underscore: `Vitos Pod` is kept as `Vitos_Pod`. The web app sends this form
 * and the API keeps it.
 */
function halfForStorage(typed: string): string {
  return typed.trim().replace(/\s+/g, "_");
}

/** The name as it is kept: both halves trimmed, their spaces kept as underscores. */
export function podNameFor(displayName: string, hashtag: string): string {
  return `${halfForStorage(displayName)}#${halfForStorage(hashtag)}`;
}

/**
 * A typed pod name as it is kept, or null when it is not shaped like one.
 * Spaces in either half become underscores; anything else is left for
 * `podNameProblem` to refuse.
 */
export function podNameForStorage(typed: string): string | null {
  const parts = splitPodName(typed);
  return parts ? podNameFor(parts.displayName, parts.hashtag) : null;
}

/** The first problem with one half of a kept name, in plain words, or undefined when it may be used. */
function halfProblem(kept: string, max: number, side: "before" | "after"): string | undefined {
  if (kept.length === 0) return `Enter a name ${side} the #.`;
  if (!HALF.test(kept)) return `Use only letters, digits, hyphens and underscores ${side} the #.`;
  if (kept.length > max) return `Keep the name ${side} the # to ${max} characters.`;
  return undefined;
}

/**
 * The first problem with a pod name as it is kept, in plain words, or
 * undefined when it may be used: a display name, a `#`, and a hashtag name,
 * each half made of letters, digits, hyphens and underscores.
 */
export function podNameProblem(kept: string): string | undefined {
  const parts = splitPodName(kept);
  if (!parts) return `Enter the name as DisplayName#HashtagName, like ${NAME_EXAMPLE}.`;
  return (
    halfProblem(parts.displayName, POD_DISPLAY_NAME_MAX, "before") ??
    halfProblem(parts.hashtag, POD_HASHTAG_MAX, "after")
  );
}

/**
 * The first problem with a pod name as it was typed, in plain words, or
 * undefined when it may be used. Spaces are allowed: each is kept as an
 * underscore, so `Vitos Pod#Best` and `Vitos_Pod#Best` are one name.
 */
export function typedPodNameProblem(typed: string): string | undefined {
  const kept = podNameForStorage(typed);
  return kept === null ? `Enter the name as DisplayName#HashtagName, like ${NAME_EXAMPLE}.` : podNameProblem(kept);
}

/** True when a kept name follows every rule. */
export function isPodName(value: unknown): value is string {
  return typeof value === "string" && podNameProblem(value) === undefined;
}

/** One half of a pod's name as a form asks for it: the name before the `#`, or the ID after it. */
export type PodNamePart = "name" | "id";

/** Longest each half may be, as the table's own rule also says. */
export const POD_PART_MAX: Record<PodNamePart, number> = {
  name: POD_DISPLAY_NAME_MAX,
  id: POD_HASHTAG_MAX,
};

/** A kept half of a name as a form's field shows it: each underscore stands for the space it keeps. */
export function podNamePartForDisplay(kept: string): string {
  return kept.replace(/_/g, " ");
}

/**
 * The two halves of a pod name as a form keeps it, each as its field shows
 * it. A name is split at its first `#`: neither half may hold one, so the
 * first is the only one. A value without a `#` is a name whose ID is still to
 * be typed.
 */
export function podNameHalves(value: string): { name: string; id: string } {
  const at = value.indexOf("#");
  return {
    name: podNamePartForDisplay(at === -1 ? value : value.slice(0, at)),
    id: podNamePartForDisplay(at === -1 ? "" : value.slice(at + 1)),
  };
}

/**
 * The pod name a form's two fields make, as it is kept: each half trimmed,
 * its spaces kept as underscores, joined by one `#`. A `#` typed inside either
 * field is dropped, because the one between the fields is the name's only one.
 */
export function podNameFromHalves(name: string, id: string): string {
  return `${halfForStorage(name.replace(/#/g, ""))}#${halfForStorage(id.replace(/#/g, ""))}`;
}

/**
 * The first problem with one half of a typed pod name, in plain words, or
 * undefined when it may be used: 1 to its own limit of letters, digits,
 * hyphens and underscores, with spaces allowed and no `#`.
 */
export function podNamePartProblem(typed: string, part: PodNamePart): string | undefined {
  const kept = halfForStorage(typed);
  const label = part === "name" ? "pod name" : "pod ID";
  if (kept.length === 0) return `Enter a ${label}.`;
  if (!HALF.test(kept)) return `Use only letters, digits, hyphens and underscores in the ${label}.`;
  const max = POD_PART_MAX[part];
  if (kept.length > max) return `Keep the ${label} to ${max} characters.`;
  return undefined;
}

/**
 * The first problem with the two halves of a typed pod name, in plain words,
 * or undefined when both may be used. The name's problem comes before the ID's.
 */
export function podNameHalvesProblem(name: string, id: string): string | undefined {
  return podNamePartProblem(name, "name") ?? podNamePartProblem(id, "id");
}

/** A pod name as it is compared and as it keys a browser's storage: lower case, so two names differing only by case are one. */
export function normalizePodName(value: string): string {
  return value.trim().toLowerCase();
}

/** The pod's address inside the app, for example `/Vitos_Pod%23Best`. The name is encoded whole, so its `#` never starts a fragment. */
export function podNamePath(name: string): string {
  return `/${encodeURIComponent(name)}`;
}

/**
 * The pod name an address points at, or null when it is not one. The first
 * segment of the address is read, decoded and checked, so `/create` and a
 * malformed `%` sequence are not pod names.
 */
export function podNameFromPath(pathname: string): string | null {
  const segment = /^\/([^/?#]+)/.exec(pathname)?.[1];
  if (!segment) return null;
  let name: string;
  try {
    name = decodeURIComponent(segment);
  } catch {
    return null;
  }
  return isPodName(name) ? name : null;
}
