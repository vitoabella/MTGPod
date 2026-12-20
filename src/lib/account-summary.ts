/**
 * The account's card and its pods, asked for once in a visit. The top bar needs
 * both to draw its avatar and its My Pods control; keeping the answer here
 * means moving between pages costs no second request, and a visitor who is not
 * signed in never asks at all.
 */
import { useEffect, useSyncExternalStore } from "react";

import { api } from "@/lib/api";
import type { MeResponse, PlayerCard } from "@shared/api";

export type AccountSummaryState = {
  status: "idle" | "loading" | "ready" | "error";
  /** The account's profile once it has arrived; null before then and after a refusal. */
  profile: MeResponse | null;
};

const IDLE: AccountSummaryState = { status: "idle", profile: null };

let state: AccountSummaryState = IDLE;
let inFlight: Promise<MeResponse | null> | null = null;
const listeners = new Set<() => void>();

function publish(next: AccountSummaryState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  return state;
}

/** Asks the API for the account's profile and keeps the answer, while any request already on its way is shared. */
function requestAccountSummary(): Promise<MeResponse | null> {
  if (inFlight) return inFlight;
  // The profile kept so far stays on screen until the new one arrives.
  publish({ status: "loading", profile: state.profile });
  inFlight = api
    .getMe()
    .then((profile) => {
      publish({ status: "ready", profile });
      return profile;
    })
    .catch(() => {
      publish({ status: "error", profile: null });
      return null;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Asks for the account's profile, once. A caller while the request is in
 * flight shares it, and a later caller gets the answer already kept. After a
 * refusal the next call tries again.
 */
export function loadAccountSummary(): Promise<MeResponse | null> {
  if (state.status === "ready") return Promise.resolve(state.profile);
  return requestAccountSummary();
}

/**
 * Asks for the account's profile again, for when something has changed it:
 * a pod the account has just made, or a name it has just claimed. A corner
 * that never asked, because nobody is signed in, asks nothing now either.
 */
export function refreshAccountSummary(): Promise<MeResponse | null> {
  if (state.status === "idle") return Promise.resolve(null);
  return requestAccountSummary();
}

/** Keeps the header's avatar in step after My profile saves a new card. */
export function rememberAccountCard(card: PlayerCard): void {
  if (!state.profile) return;
  publish({ ...state, profile: { ...state.profile, card } });
}

/** The account's card and pods, fetched the first time a signed-in corner asks for them. */
export function useAccountSummary(enabled: boolean): AccountSummaryState {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    if (enabled && current.status === "idle") void loadAccountSummary();
  }, [enabled, current.status]);
  return current;
}
