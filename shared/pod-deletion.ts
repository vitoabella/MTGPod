/**
 * A pod's deletion. An owner asks for it, the pod is archived at once, and it
 * is deleted POD_DELETION_DAYS days later unless an owner cancels first.
 *
 * Nothing is removed when a pod is deleted. Its games, its trophies and its
 * figures stay where they are, on the server and on the boards, so the pods it
 * is ranked beside keep their places. What ends is the pod itself: its keys
 * stop working, its settings close, and nothing more can be recorded in it.
 */

/** How many days an owner has to cancel a pod's deletion before the pod is deleted. */
export const POD_DELETION_DAYS = 60;

const DAY_MS = 86_400_000;

/** The moment a pod is deleted: POD_DELETION_DAYS days after its deletion was requested. */
export function podDeletionDueAt(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + POD_DELETION_DAYS * DAY_MS);
}

/** Where a pod stands on its way to being deleted. */
export type PodDeletionState = "none" | "pending" | "deleted";

/**
 * `none` while no owner has asked, `pending` for the POD_DELETION_DAYS days
 * that follow, and `deleted` once that time has passed. The state follows the
 * clock rather than a stored mark, so a pod is deleted on time even when the
 * server was not running at the moment its time came.
 */
export function podDeletionState(requestedAt: Date | null, now: Date): PodDeletionState {
  if (requestedAt === null) return "none";
  return now.getTime() >= podDeletionDueAt(requestedAt).getTime() ? "deleted" : "pending";
}

/** The owner who asked for a pod's deletion. */
export type PodDeletionRequester =
  /**
   * A signed-in account that owns the pod. `name` is the account's ID, or its
   * display name while the account has not chosen one, as it stood when the
   * account asked.
   */
  | { kind: "account"; name: string }
  /** An owner who holds the pod's owner link and is not signed in as an owner of the pod. */
  | { kind: "ownerLink" };

/** A pod's deletion as its pages show it. Null on a pod that no owner has asked to delete. */
export type PodDeletion = {
  /** When an owner asked to delete the pod. */
  requestedAt: string;
  /** When the pod is deleted, unless an owner cancels first. */
  dueAt: string;
  /** True once the pod is deleted. Nothing brings it back. */
  deleted: boolean;
  /** The owner who asked. */
  requestedBy: PodDeletionRequester;
};

/** The owner who asked, as a sentence names them: "Ada#99" or "an owner who holds the owner link". */
export function podDeletionRequesterName(requester: PodDeletionRequester): string {
  return requester.kind === "account" ? requester.name : "an owner who holds the owner link";
}
