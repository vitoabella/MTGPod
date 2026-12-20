import { describe, expect, it } from "vitest";

import {
  POD_SETTINGS_GROUPS,
  POD_SETTINGS_SECTION_IDS,
  podSettingsGroups,
  podSettingsHeadingId,
  podSettingsPanelId,
  podSettingsSectionId,
  podSettingsSectionOnScreen,
  podSettingsTabId,
} from "./pod-settings-sections";

const ALL = { inviteLink: true, ownerKey: true, owner: true, pendingDeletion: false };
const NONE = { inviteLink: false, ownerKey: false, owner: false, pendingDeletion: false };

const idsOf = (groups: ReturnType<typeof podSettingsGroups>) => groups.flatMap((group) => group.sections.map((section) => section.id));

describe("the sections of the pod settings", () => {
  it("name every section once, with a label and an id of its own", () => {
    const ids = POD_SETTINGS_GROUPS.flatMap((group) => group.sections.map((section) => section.id));

    expect(ids).toEqual([...POD_SETTINGS_SECTION_IDS]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(POD_SETTINGS_GROUPS.every((group) => group.label.length > 0 && group.sections.length > 0)).toBe(true);
    expect(POD_SETTINGS_GROUPS.flatMap((group) => group.sections).every((section) => section.label.length > 0)).toBe(
      true,
    );
  });

  it("give each section its own heading, tab and panel", () => {
    const headings = POD_SETTINGS_SECTION_IDS.map(podSettingsHeadingId);
    const tabs = POD_SETTINGS_SECTION_IDS.map(podSettingsTabId);
    const panels = POD_SETTINGS_SECTION_IDS.map(podSettingsPanelId);

    expect(new Set(headings).size).toBe(headings.length);
    expect(new Set(tabs).size).toBe(tabs.length);
    expect(new Set(panels).size).toBe(panels.length);
    expect(podSettingsHeadingId("account")).toBe("account-heading");
    expect(podSettingsHeadingId("invite-link")).toBe("invite-link-heading");
    expect(podSettingsHeadingId("delete")).toBe("delete-heading");
  });

  it("stand in three groups: the pod, its people and the way in", () => {
    expect(POD_SETTINGS_GROUPS.map((group) => group.label)).toEqual(["The pod", "People", "Access"]);
    expect(POD_SETTINGS_GROUPS.map((group) => group.sections.map((section) => section.id))).toEqual([
      ["details", "look"],
      ["people", "commanders"],
      ["account", "invite-link", "owner-link", "device", "delete"],
    ]);
  });
});

describe("which sections the page can show", () => {
  it("shows all of them while this browser holds the owner key and owns the pod", () => {
    expect(idsOf(podSettingsGroups(ALL))).toEqual([...POD_SETTINGS_SECTION_IDS]);
  });

  it("leaves out the links that need a key this browser does not hold", () => {
    expect(idsOf(podSettingsGroups(NONE))).toEqual(["details", "look", "people", "commanders", "account"]);
    // The group of Access still stands: Keep this pod safe needs no key.
    expect(podSettingsGroups(NONE).map((group) => group.label)).toEqual(["The pod", "People", "Access"]);
  });

  it("shows the invite link alone when this browser holds the invite key but not the owner key", () => {
    expect(idsOf(podSettingsGroups({ inviteLink: true, ownerKey: false, owner: true, pendingDeletion: false }))).toEqual([
      "details",
      "look",
      "people",
      "commanders",
      "account",
      "invite-link",
      "delete",
    ]);
  });

  it("shows Delete pod to an owner and to nobody else", () => {
    // An account with the owner role owns the pod without holding the owner key.
    expect(idsOf(podSettingsGroups({ inviteLink: false, ownerKey: false, owner: true, pendingDeletion: false }))).toEqual([
      "details",
      "look",
      "people",
      "commanders",
      "account",
      "delete",
    ]);
    expect(idsOf(podSettingsGroups({ inviteLink: true, ownerKey: true, owner: false, pendingDeletion: false }))).not.toContain(
      "delete",
    );
  });

  it("leaves only Delete pod on a pod that is pending deletion, whatever else this browser holds", () => {
    const pending = podSettingsGroups({ ...ALL, pendingDeletion: true });
    expect(idsOf(pending)).toEqual(["delete"]);
    expect(pending.map((group) => group.label)).toEqual(["Access"]);
    // Someone who is not an owner has nothing at all to show for it.
    expect(podSettingsGroups({ ...NONE, pendingDeletion: true })).toEqual([]);
  });
});

describe("the section the address names", () => {
  it("is a section that stands on the page, and nothing else", () => {
    expect(podSettingsSectionId("look")).toBe("look");
    expect(podSettingsSectionId("people")).toBe("people");
    expect(podSettingsSectionId("owner-link", podSettingsGroups(NONE))).toBeNull();
    expect(podSettingsSectionId("trophies")).toBeNull();
    expect(podSettingsSectionId("")).toBeNull();
    expect(podSettingsSectionId(null)).toBeNull();
    expect(podSettingsSectionId(undefined)).toBeNull();
  });

  it("falls back to the first section that stands on the page", () => {
    expect(podSettingsSectionOnScreen(null, podSettingsGroups(ALL))).toBe("details");
    expect(podSettingsSectionOnScreen("owner-link", podSettingsGroups(ALL))).toBe("owner-link");
    expect(podSettingsSectionOnScreen("owner-link", podSettingsGroups(NONE))).toBe("details");
    expect(podSettingsSectionOnScreen("nonsense", podSettingsGroups(ALL))).toBe("details");
  });

  it("is Delete pod on a pod that is pending deletion, whatever the address names", () => {
    const pending = podSettingsGroups({ ...ALL, pendingDeletion: true });
    expect(podSettingsSectionOnScreen(null, pending)).toBe("delete");
    expect(podSettingsSectionOnScreen("people", pending)).toBe("delete");
    expect(podSettingsSectionOnScreen("delete", pending)).toBe("delete");
  });
});
