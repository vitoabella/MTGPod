/**
 * What the top bar's account corner shows: the one pod control beside the
 * avatar, and the rows of its two menus. The rules live here, apart from the
 * component, so they can be read and tested without a browser.
 */
import type { PodMembership } from "@shared/api";

import { roleLabel } from "@/lib/membership";
import { podPath } from "@/lib/pod-view";

/** The anchor of the pods section on My profile. `ProfilePage` puts it on that section. */
export const PROFILE_PODS_ANCHOR = "pods";

/** My profile, at its pods section: where "My Pods" leads when it is pressed. */
export const PROFILE_PODS_PATH = `/me#${PROFILE_PODS_ANCHOR}`;

/** Where a pod's first action goes when the account has not joined one yet. */
export const CREATE_POD_PATH = "/create";

/**
 * Where the account's Settings page will live. It is not a page yet, so the
 * menu does not draw an item for it: when the page exists, add
 * `{ label: "Settings", to: ACCOUNT_SETTINGS_PATH }` to `ACCOUNT_MENU_LINKS`
 * below and register that address in `src/App.tsx`.
 */
export const ACCOUNT_SETTINGS_PATH = "/me/settings";

export type AccountMenuLink = {
  label: string;
  to: string;
};

/**
 * The account menu's page links, in the order they stand. Settings waits here
 * as `ACCOUNT_SETTINGS_PATH` until its page exists; an item that leads nowhere
 * is not drawn.
 */
export const ACCOUNT_MENU_LINKS: readonly AccountMenuLink[] = [{ label: "My profile", to: "/me" }];

export type PodBarAction = {
  kind: "pods" | "create";
  label: "My Pods" | "Create a pod";
  to: string;
};

/**
 * The account corner's one pod control. Until the pods are known (`null`) it
 * reads My Pods, so it never offers to create a pod an account may already
 * have; an account known to have none is offered the way to its first one.
 */
export function podBarAction(pods: readonly PodMembership[] | null): PodBarAction {
  if (pods?.length === 0) return { kind: "create", label: "Create a pod", to: CREATE_POD_PATH };
  return { kind: "pods", label: "My Pods", to: PROFILE_PODS_PATH };
}

/** One pod in the My Pods dropdown. */
export type PodMenuEntry = {
  slug: string;
  name: string;
  to: string;
  /** The account's role there, in words, or null when it only claimed a name in the pod. */
  role: string | null;
};

/** The pods the account joined, in the API's order (newest first), each with its role when it has one. */
export function podMenuEntries(pods: readonly PodMembership[]): PodMenuEntry[] {
  return pods.map(({ pod, role }) => ({
    slug: pod.slug,
    name: pod.name,
    to: podPath(pod.slug),
    role: role ? roleLabel(role) : null,
  }));
}
