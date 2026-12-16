/**
 * The owner strip's actions: who sees which, in the order they stand, and the
 * words the invite link uses. The rule lives here rather than in the page's
 * JSX, so the strip and its tests read the same sentence.
 */

/** One action of the owner strip, in the order the strip draws them. */
export type PodActionId = "settings" | "invite-link" | "add-player";

/** The invite link's name, on its button and on the card the button opens. */
export const INVITE_LINK_LABEL = "Invite link";

/** What the invite link's card says right after a copy. */
export const INVITE_LINK_COPIED_CARD = "Copied";

/** What the strip keeps saying under its actions after a link was copied. */
export const INVITE_LINK_COPIED_NOTICE =
  "Link copied. It works like a password: keep it to yourself.";

/** What the strip knows about the caller. */
export type PodActionCaller = {
  /** True for the owner key or for an account with the owner role. */
  isOwner: boolean;
  /** True for anyone who may record games: the owner key, an owner or a recorder. */
  canRecord: boolean;
  /**
   * True while this browser holds the pod's owner key. The link can only be
   * copied from the browser that holds it.
   */
  holdsOwnerKey: boolean;
};

/**
 * The actions a caller may press, in the strip's order: Pod settings and the
 * invite link for the pod's owner, Add player for everyone who may record.
 * Somebody who may not record has no strip at all, and so no actions.
 */
export function podActionIds(caller: PodActionCaller): PodActionId[] {
  if (!caller.canRecord) return [];
  const ids: PodActionId[] = [];
  if (caller.isOwner) ids.push("settings");
  if (caller.isOwner && caller.holdsOwnerKey) ids.push("invite-link");
  ids.push("add-player");
  return ids;
}
