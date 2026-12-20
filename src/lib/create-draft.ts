/**
 * The create flow's last step shows a pod's two links. Both keys are kept by
 * the browser as soon as the pod is made, so nothing is lost by leaving; but
 * the response is also kept in this tab's sessionStorage, so that a visitor
 * who refreshes or wanders off before opening the pod finds the links again
 * when the create page comes back.
 */
import type { CreatePodResponse, PodSummary } from "@shared/api";
import { isPodName } from "@shared/pod-name";

import type { StorageLike } from "@/lib/owner-key";

const DRAFT_KEY = "mtgpod.createDraft";
const VERSION = 1;

function browserSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPodSummary(value: unknown): value is PodSummary {
  if (!isRecord(value)) return false;
  return (
    // A pod is named by a name that follows the rules; a draft from before names
    // were addresses is not one this app can open.
    isPodName(value.name) &&
    (value.tagline === null || typeof value.tagline === "string") &&
    typeof value.isPrivate === "boolean" &&
    Array.isArray(value.seasonIds) &&
    value.seasonIds.every((id) => typeof id === "string")
  );
}

function isCreatePodResponse(value: unknown): value is CreatePodResponse {
  return (
    isRecord(value) &&
    isPodSummary(value.pod) &&
    typeof value.ownerToken === "string" &&
    value.ownerToken.length > 0 &&
    // A draft from before invite links existed cannot show the link the last step is for.
    typeof value.inviteToken === "string" &&
    value.inviteToken.length > 0
  );
}

/** The unsaved creation for this tab, or null when there is none or it is unreadable. */
export function readCreateDraft(storage: StorageLike | null = browserSessionStorage()): CreatePodResponse | null {
  if (!storage) return null;

  let raw: string | null;
  try {
    raw = storage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== VERSION || !isCreatePodResponse(parsed.created)) {
      discardDraft(storage);
      return null;
    }
    return parsed.created;
  } catch {
    discardDraft(storage);
    return null;
  }
}

function discardDraft(storage: StorageLike): void {
  try {
    storage.removeItem(DRAFT_KEY);
  } catch {
    // Leave it; the next visit will try again.
  }
}

export function writeCreateDraft(
  created: CreatePodResponse,
  storage: StorageLike | null = browserSessionStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify({ version: VERSION, created }));
    return true;
  } catch {
    return false;
  }
}

export function clearCreateDraft(storage: StorageLike | null = browserSessionStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(DRAFT_KEY);
  } catch {
    // The tab's storage refused the change; the draft may return on the next visit.
  }
}
