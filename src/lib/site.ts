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
import { API, type SitePicture, type SitePixelIcon } from "@shared/api";
import type { PictureIconSlot } from "@shared/site";
import type { SiteResponse } from "@shared/api";
import { NO_SITE_SWITCHES, siteOptionsOf, type SiteSwitches } from "@shared/site";

export type SiteState = {
  status: "idle" | "loading" | "ready" | "error";
  /** The site's own answer once it has arrived. */
  site: SiteResponse;
};

/** What stands in until the answer arrives, and after a failure: no announcement, every choice offered, and the app's own fonts and icons. */
export const EMPTY_SITE: SiteResponse = {
  announcement: null,
  options: siteOptionsOf(NO_SITE_SWITCHES),
  fonts: [],
  pictures: [],
  pixelIcons: [],
  seasons: [],
  googleSignIn: false,
};

/** The uploaded picture standing in for a picture icon, as the address the page loads it from, or null. */
export function sitePictureSrc(pictures: readonly SitePicture[], slot: PictureIconSlot): string | null {
  const picture = pictures.find((candidate) => candidate.slot === slot);
  return picture ? API.sitePicture(picture.slot, picture.id) : null;
}

/** The uploaded pixel icon standing in for a glyph or a card's symbol, or null. `slot` is looked up as given, so a name the app has no slot for finds nothing. */
export function sitePixelIconCells(icons: readonly SitePixelIcon[], slot: string): string[][] | null {
  return icons.find((icon) => icon.slot === slot)?.cells ?? null;
}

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
 * What the whole site shares, as far as it has been read. This never asks
 * the API: anything may read it, including the demo, which makes no request
 * of the API and so always shows the app's own choices, fonts and icons.
 * `useLoadSite` starts the reading.
 */
export function useSite(): SiteState {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * Reads what the whole site shares, once in a visit, when `enabled`. After a
 * failure the defaults stand until the next page load, so a server that
 * cannot answer is not asked over and over.
 */
export function useLoadSite(enabled = true): void {
  const current = useSite();
  useEffect(() => {
    if (enabled && current.status === "idle") void loadSite();
  }, [enabled, current.status]);
}
