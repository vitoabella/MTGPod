/**
 * A pod's deletion. An owner asks for it, and from that moment the pod is
 * archived: it stays open, but nothing in it can be changed. When anyone else
 * is in the pod, it is deleted POD_DELETION_DAYS days later unless an owner
 * cancels first, so that everyone in it is told and can answer. When the owner
 * who asks is the only one in the pod, it is deleted at once: there is nobody
 * else to tell.
 *
 * Nothing is removed when a pod is deleted. Its games, its trophies and its
 * figures stay where they are, on the server and on the boards, so the pods it
 * is ranked beside keep their places. What ends is the pod itself: its keys
 * stop working, its settings close, and nothing more can be recorded in it.
 */

/** How many days the pod waits to be deleted when anyone else is in it, so that an owner can cancel first. */
export const POD_DELETION_DAYS = 60;

const DAY_MS = 86_400_000;

/** What a pod keeps about a deletion an owner has asked for. */
export type PodDeletionMarks = {
  /** When an owner asked to delete the pod, or null while none has. */
  deletionRequestedAt: Date | null;
  /**
   * When the pod is deleted. Null for a deletion asked for before this was
   * kept: such a pod is deleted POD_DELETION_DAYS days after the request.
   */
  deletionDueAt: Date | null;
};

/**
 * The moment a pod is deleted when an owner asks to delete it at
 * `requestedAt`. `atOnce` is true when the owner is the only one in the pod:
 * the pod is deleted as they ask. Otherwise the deletion waits
 * POD_DELETION_DAYS days, so that anyone else in the pod can answer.
 */
export function podDeletionDueAt(requestedAt: Date, atOnce: boolean): Date {
  return atOnce ? requestedAt : new Date(requestedAt.getTime() + POD_DELETION_DAYS * DAY_MS);
}

/**
 * The moment a pod is due to be deleted, from what it keeps, or null while no
 * owner has asked. A deletion asked for before its due moment was kept is due
 * POD_DELETION_DAYS days after the request.
 */
export function podDeletionDue(marks: PodDeletionMarks): Date | null {
  const requestedAt = marks.deletionRequestedAt;
  if (requestedAt === null) return null;
  return marks.deletionDueAt ?? podDeletionDueAt(requestedAt, false);
}

/** Where a pod stands on its way to being deleted. */
export type PodDeletionState = "none" | "pending" | "deleted";

/**
 * `none` while no owner has asked, `pending` until the moment the pod is due
 * to be deleted, and `deleted` from that moment. The state follows the clock
 * rather than a stored mark, so a pod is deleted on time even when the server
 * was not running at the moment its time came.
 */
export function podDeletionState(marks: PodDeletionMarks, now: Date): PodDeletionState {
  const dueAt = podDeletionDue(marks);
  if (dueAt === null) return "none";
  return now.getTime() >= dueAt.getTime() ? "deleted" : "pending";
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
  /**
   * When the pod is deleted, unless an owner cancels first: the moment it was
   * asked for when the owner who asked was the only one in the pod, and
   * POD_DELETION_DAYS days later otherwise.
   */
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
