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
 * Where the account's Settings page lives: its privacy settings, starting
 * with who may see its extended stats.
 */
export const ACCOUNT_SETTINGS_PATH = "/me/settings";

export type AccountMenuLink = {
  label: string;
  to: string;
};

/**
 * The account menu's page links, in the order they stand: My profile, then
 * Settings, then the Sign out action the corner draws after them.
 */
export const ACCOUNT_MENU_LINKS: readonly AccountMenuLink[] = [
  { label: "My profile", to: "/me" },
  { label: "Settings", to: ACCOUNT_SETTINGS_PATH },
];

/** Where the site's administration lives. Only a site administrator is offered it. */
export const ADMIN_PATH = "/admin";

/**
 * The rows of the avatar's menu, in the order they stand: My profile, then
 * Settings, then, for a site administrator, Admin. The Sign out action the
 * corner draws after them is not a link.
 */
export function accountMenuLinks(siteAdmin: boolean): readonly AccountMenuLink[] {
  return siteAdmin ? [...ACCOUNT_MENU_LINKS, { label: "Admin", to: ADMIN_PATH }] : ACCOUNT_MENU_LINKS;
}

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
  podName: string;
  name: string;
  to: string;
  /** The account's role there, in words, or null when it only claimed a name in the pod. */
  role: string | null;
};

/** The pods the account joined, in the API's order (newest first), each with its role when it has one. */
export function podMenuEntries(pods: readonly PodMembership[]): PodMenuEntry[] {
  return pods.map(({ pod, role }) => ({
    podName: pod.name,
    name: pod.name,
    to: podPath(pod.name),
    role: role ? roleLabel(role) : null,
  }));
}
