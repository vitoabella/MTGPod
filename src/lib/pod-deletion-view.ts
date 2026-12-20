/**
 * What the screens say about a pod's deletion. Kept pure, so the words can be
 * checked without a browser.
 */
import { podDeletionRequesterName, type PodDeletion } from "@shared/pod-deletion";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** `18 Feb 2027` from an ISO moment, on the visitor's own clock. */
export function formatDeletionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * The owner who asked, ready to start a sentence: "Ada#the_Archivist", or "An
 * owner who holds the owner link" when the owner has no account to name.
 */
export function deletionRequester(deletion: PodDeletion): string {
  const name = podDeletionRequesterName(deletion.requestedBy);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** "Ada#the_Archivist asked to delete this pod on 20 Dec 2026." */
export function deletionRequestSentence(deletion: PodDeletion): string {
  return `${deletionRequester(deletion)} asked to delete this pod on ${formatDeletionDate(deletion.requestedAt)}.`;
}

/**
 * While the pod is pending: "It will be deleted on 18 Feb 2027 unless an owner
 * cancels." Once it is deleted: "It was deleted on 18 Feb 2027."
 */
export function deletionDueSentence(deletion: PodDeletion): string {
  const day = formatDeletionDate(deletion.dueAt);
  return deletion.deleted ? `It was deleted on ${day}.` : `It will be deleted on ${day} unless an owner cancels.`;
}
