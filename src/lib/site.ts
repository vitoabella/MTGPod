/**
 * What the whole site shares, asked for once in a visit. Every page shows
 * the announcement, and the other parts of the administration (the choices
 * pods and accounts make, the fonts and icons in use, the seasons that were
 * set up) are read from here too as they are built.
 *
 * The answer is public and holds nothing that is not shown on the site. If
 * it cannot be read, the pages keep the defaults and nothing else changes.
 */
import { useEffect, useSyncExternalStore } from "react";

import { api } from "@/lib/api";
import { applySiteFonts } from "@/lib/site-fonts";
import type { SiteResponse } from "@shared/api";
import { NO_SITE_SWITCHES, siteOptionsOf, type SiteSwitches } from "@shared/site";

export type SiteState = {
  status: "idle" | "loading" | "ready" | "error";
  /** The site's own answer once it has arrived. */
  site: SiteResponse;
};

/** What stands in until the answer arrives, and after a failure: no announcement, every choice offered and the app's own fonts. */
export const EMPTY_SITE: SiteResponse = { announcement: null, options: siteOptionsOf(NO_SITE_SWITCHES), fonts: [] };

export type { SiteSwitches };

const IDLE: SiteState = { status: "idle", site: EMPTY_SITE };

let state = IDLE;
let inFlight: Promise<SiteResponse> | null = null;
const listeners = new Set<() => void>();

function publish(next: SiteState) {
  state = next;
  // The fonts reach every page from here, as soon as the answer arrives or the administrator saves a new one.
  applySiteFonts(next.site.fonts);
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

/**
 * Asks for what the site shares, once. A caller while the request is in
 * flight shares it, and a later caller gets the answer already kept. After
 * a failure the next call tries again.
 */
export function loadSite(): Promise<SiteResponse> {
  if (state.status === "ready") return Promise.resolve(state.site);
  if (inFlight) return inFlight;

  publish({ status: "loading", site: state.site });
  inFlight = api
    .getSite()
    .then((site) => {
      publish({ status: "ready", site });
      return site;
    })
    .catch(() => {
      publish({ status: "error", site: EMPTY_SITE });
      return EMPTY_SITE;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Keeps an answer the administrator just saved, so every page shows it without asking again. */
export function rememberSite(site: SiteResponse): void {
  publish({ status: "ready", site });
}

/**
 * The choices a picker shows: those the site offers, and the one already
 * chosen even when it is no longer offered, so a pod or an account can still
 * see what it has. A choice that is switched off cannot be chosen anew: the
 * API refuses it.
 */
export function offeredChoices<T extends string>(all: readonly T[], offered: readonly string[], current: T | null): T[] {
  const shown = all.filter((choice) => offered.includes(choice));
  if (current !== null && !shown.includes(current) && all.includes(current)) shown.push(current);
  return shown;
}

/**
 * What the whole site shares, fetched the first time anything asks for it.
 * After a failure the defaults stand, and the next page load tries again,
 * so a server that cannot answer is not asked over and over.
 */
export function useSite(): SiteState {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    if (current.status === "idle") void loadSite();
  }, [current.status]);
  return current;
}
