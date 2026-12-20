/**
 * The sections of the pod settings: the order the sidebar lists them in, the
 * groups it sorts them under, and which of them stand on the page. Kept pure
 * so the sidebar, the panels and the address can be checked without a browser.
 *
 * A section is named by a short id. The address carries the section on screen
 * as `?section=<id>`, so a reload or a link opens the page where it was left,
 * and the id of a section's heading is made from it, as the outline names a
 * section by its heading.
 */

export const POD_SETTINGS_SECTION_IDS = [
  "details",
  "look",
  "people",
  "commanders",
  "account",
  "invite-link",
  "owner-link",
  "device",
  "delete",
] as const;

export type PodSettingsSectionId = (typeof POD_SETTINGS_SECTION_IDS)[number];

export type PodSettingsSection = {
  id: PodSettingsSectionId;
  /** What the section's heading says: the sidebar's label and the tab's name. */
  label: string;
};

export type PodSettingsSectionGroup = {
  /** The group's name, such as People: a quiet label over its sections. */
  label: string;
  sections: readonly PodSettingsSection[];
};

/** Every section of the settings, in the order the sidebar lists them. */
export const POD_SETTINGS_GROUPS: readonly PodSettingsSectionGroup[] = [
  {
    label: "The pod",
    sections: [
      { id: "details", label: "Pod details" },
      { id: "look", label: "The look" },
    ],
  },
  {
    label: "People",
    sections: [
      { id: "people", label: "Players & members" },
      { id: "commanders", label: "Commanders" },
    ],
  },
  {
    label: "Access",
    sections: [
      { id: "account", label: "Keep this pod safe" },
      { id: "invite-link", label: "Invite link" },
      { id: "owner-link", label: "Owner link" },
      { id: "device", label: "This browser" },
      { id: "delete", label: "Delete pod" },
    ],
  },
];

export type PodSettingsKeys = {
  /**
   * True while the Invite link section stands on the page: this browser holds
   * one of the pod's keys and the visitor owns the pod.
   */
  inviteLink: boolean;
  /** True while this browser holds the owner key, which the Owner link and This browser sections need. */
  ownerKey: boolean;
  /** True while the visitor owns the pod, by the owner link or by an account with the owner role. Delete pod needs it. */
  owner: boolean;
  /**
   * True while the pod is pending deletion. The pod is archived then, so none
   * of its settings can be changed until an owner cancels: only the section
   * that shows the deletion, and lets an owner cancel it, stands on the page.
   */
  pendingDeletion: boolean;
};

/**
 * The groups as the page can show them: a section whose key this browser does
 * not hold is left out, with a group that is left empty. On a pod that is
 * pending deletion only Delete pod remains, as nothing else can be changed.
 */
export function podSettingsGroups(keys: PodSettingsKeys): PodSettingsSectionGroup[] {
  const hidden = new Set<PodSettingsSectionId>();
  if (!keys.inviteLink) hidden.add("invite-link");
  if (!keys.ownerKey) {
    hidden.add("owner-link");
    hidden.add("device");
  }
  if (!keys.owner) hidden.add("delete");
  if (keys.pendingDeletion) {
    for (const id of POD_SETTINGS_SECTION_IDS) if (id !== "delete") hidden.add(id);
  }
  return POD_SETTINGS_GROUPS.flatMap((group) => {
    const sections = group.sections.filter((section) => !hidden.has(section.id));
    return sections.length > 0 ? [{ ...group, sections }] : [];
  });
}

/**
 * The id a value from the address names, when it is a section the page can
 * show; null for anything else, so a stale or hand-made address opens the
 * first section rather than nothing.
 */
export function podSettingsSectionId(
  value: string | null | undefined,
  groups: readonly PodSettingsSectionGroup[] = POD_SETTINGS_GROUPS,
): PodSettingsSectionId | null {
  if (!value) return null;
  const known = POD_SETTINGS_SECTION_IDS.find((id) => id === value);
  if (!known) return null;
  return groups.some((group) => group.sections.some((section) => section.id === known)) ? known : null;
}

/** The section on screen: the one the address names, when it stands on the page, and otherwise the first that does. */
export function podSettingsSectionOnScreen(
  requested: string | null | undefined,
  groups: readonly PodSettingsSectionGroup[],
): PodSettingsSectionId {
  return podSettingsSectionId(requested, groups) ?? groups[0]?.sections[0]?.id ?? "details";
}

/** The id of a section's heading, which its panel is named by and a jump leaves focus on. */
export function podSettingsHeadingId(id: PodSettingsSectionId): string {
  return `${id}-heading`;
}

/** The id of a section's tab in the sidebar. */
export function podSettingsTabId(id: PodSettingsSectionId): string {
  return `tab-${id}`;
}

/** The id of a section's panel, which its tab controls. */
export function podSettingsPanelId(id: PodSettingsSectionId): string {
  return `panel-${id}`;
}
