/**
 * The words a pod's member list uses: what each role may do, and how a refusal
 * from the API is said in plain language.
 */
import { isApiRequestError, messageForError } from "@/lib/api";
import type { PodMember, PodRole } from "@shared/api";

export const POD_ROLES: readonly PodRole[] = ["owner", "recorder", "member"];

export const ROLE_LABEL: Record<PodRole, string> = {
  owner: "Owner",
  recorder: "Recorder",
  member: "Member",
};

export const ROLE_DESCRIPTION: Record<PodRole, string> = {
  owner: "Can record games and manage this pod, including its members.",
  recorder: "Can record, edit and delete games, and add players.",
  member: "Can see the games of a private pod.",
};

export function roleLabel(role: PodRole | null | undefined): string {
  return role ? ROLE_LABEL[role] : "Visitor";
}

export function roleDescription(role: PodRole): string {
  return ROLE_DESCRIPTION[role];
}

/** Your own account is managed by another owner, so the page does not offer it. */
export function canManageMember(member: PodMember, currentUserId: string | null | undefined): boolean {
  return !currentUserId || member.userId !== currentUserId;
}

/** Why a member row has no controls, or null when it does. */
export function memberManageNote(member: PodMember, currentUserId: string | null | undefined): string | null {
  if (canManageMember(member, currentUserId)) return null;
  return "This is your account. Another owner can change or remove it.";
}

/**
 * The API's refusal, kept as the API said it when it is specific, and given a
 * plain fallback when the code alone explains it.
 */
export function memberRefusal(error: unknown): string {
  if (isApiRequestError(error)) {
    if (error.code === "not_allowed") {
      return error.message || "Only an owner of this pod can change its members.";
    }
    if (error.code === "sign_in_required") {
      return "Sign in as an owner to manage this pod's members.";
    }
    if (error.code === "owner_key_required") {
      return "This pod needs its owner link or an owner account before its members can change.";
    }
    if (error.code === "conflict") {
      return error.message || "That change would leave the pod without an owner.";
    }
  }
  return messageForError(error);
}
