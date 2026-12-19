import { describe, expect, it } from "vitest";

import {
  ACCOUNT_MENU_LINKS,
  ACCOUNT_SETTINGS_PATH,
  ADMIN_PATH,
  CREATE_POD_PATH,
  PROFILE_PODS_ANCHOR,
  PROFILE_PODS_PATH,
  accountMenuLinks,
  podBarAction,
  podMenuEntries,
} from "./account-corner-view";
import type { PodMembership, PodRole, PodSummary } from "@shared/api";

/** A pod on the account's list: only the parts the corner reads are filled in. */
function membership(slug: string, name: string, role: PodRole | null): PodMembership {
  const pod: PodSummary = {
    slug,
    name,
    tagline: null,
    isPrivate: false,
    seasonIds: [],
    skin: { accent: "gold", pattern: "grid" },
    banner: { scene: "void" },
    timeZone: "UTC",
  };
  return { pod, role, player: null, players: [], record: null, hiddenFromBoard: false };
}

describe("the bar's pod control", () => {
  it("offers My Pods, at the profile's pods section, once the account has a pod", () => {
    expect(podBarAction([membership("a-pod", "A Pod", "owner")])).toEqual({
      kind: "pods",
      label: "My Pods",
      to: PROFILE_PODS_PATH,
    });
    expect(PROFILE_PODS_PATH).toBe(`/me#${PROFILE_PODS_ANCHOR}`);
  });

  it("reads My Pods until the pods are known, so it never offers a first pod twice", () => {
    expect(podBarAction(null).kind).toBe("pods");
    expect(podBarAction(null).label).toBe("My Pods");
  });

  it("offers Create a pod in its place when the account has joined none", () => {
    expect(podBarAction([])).toEqual({ kind: "create", label: "Create a pod", to: CREATE_POD_PATH });
    expect(CREATE_POD_PATH).toBe("/create");
  });
});

describe("the My Pods dropdown", () => {
  it("lists the account's pods in the order the API gives them, each linking to its page", () => {
    const entries = podMenuEntries([
      membership("new-pod", "New Pod", "owner"),
      membership("old-pod", "Old Pod", null),
    ]);

    expect(entries.map((entry) => entry.name)).toEqual(["New Pod", "Old Pod"]);
    expect(entries[0]?.to).toBe("/p/new-pod");
    expect(entries[1]?.to).toBe("/p/old-pod");
  });

  it("says the role quietly where the list knows one, and nothing where it has none", () => {
    const entries = podMenuEntries([
      membership("a", "A", "owner"),
      membership("b", "B", "recorder"),
      membership("c", "C", "member"),
      membership("d", "D", null),
    ]);

    expect(entries.map((entry) => entry.role)).toEqual(["Owner", "Recorder", "Member", null]);
  });

  it("has no entries for an account with no pods", () => {
    expect(podMenuEntries([])).toEqual([]);
  });
});

describe("the account menu", () => {
  it("leads to My profile and then to Settings", () => {
    expect(ACCOUNT_MENU_LINKS).toEqual([
      { label: "My profile", to: "/me" },
      { label: "Settings", to: "/me/settings" },
    ]);
    expect(ACCOUNT_SETTINGS_PATH).toBe("/me/settings");
  });

  it("offers the Admin page after Settings to a site administrator, and to nobody else", () => {
    expect(ADMIN_PATH).toBe("/admin");
    expect(accountMenuLinks(false)).toEqual(ACCOUNT_MENU_LINKS);
    expect(accountMenuLinks(true)).toEqual([
      { label: "My profile", to: "/me" },
      { label: "Settings", to: "/me/settings" },
      { label: "Admin", to: "/admin" },
    ]);
  });
});
