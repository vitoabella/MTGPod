/**
 * The preview of a Google sign-in.
 *
 * Google sign-in is not connected yet. Until it is, the sign-in screen offers
 * a preview of it: the visitor types the name a Google account would give,
 * the app reads it the way a real sign-in will (shared/google-name.ts), rolls
 * a character for the card, and opens the profile that account would have.
 * Nothing is saved anywhere but this tab, and the preview lasts until the tab
 * closes.
 */
import {
  CARD_ARTS,
  CARD_BODIES,
  CARD_HAIRS,
  CARD_SKINS,
  DEFAULT_PLAYER_CARD,
  type AccountIdentity,
  type PlayerCard,
} from "@shared/api";
import { googleAccountNames, randomGoogleNumber } from "@shared/google-name";
import { NO_SITE_SWITCHES, siteOptionsOf } from "@shared/site";

import { characterOf, randomCharacter } from "@/lib/player-card-parts";

/** Where the preview of My profile lives. It is not the page behind the sign-in guard. */
export const PROFILE_PREVIEW_PATH = "/me/preview";

/** How many numbers are drawn when the one before them belongs to an account that exists. */
const NUMBER_TRIES = 5;

const STORAGE_KEY = "mtgpod:google-preview";
const MANA_COLORS: readonly string[] = ["W", "U", "B", "R", "G"];

/** The account a Google sign-in preview shows: the name it was given and what it makes. */
export type GooglePreviewAccount = {
  /** The name the visitor typed, as Google would print it. */
  fullName: string;
  identity: AccountIdentity;
  /** The card rolled for the account: a random character on the default card. */
  card: PlayerCard;
};

/** A random character on the default card. The art, the mana colors and the flavor text stay as they are. */
export function previewCard(random: () => number = Math.random): PlayerCard {
  // The preview is sample data, so it rolls from every choice the app holds.
  return { ...DEFAULT_PLAYER_CARD, ...randomCharacter(characterOf(DEFAULT_PLAYER_CARD), siteOptionsOf(NO_SITE_SWITCHES), random) };
}

export type GooglePreviewOptions = {
  /** Math.random, or a stand-in for a test. */
  random?: () => number;
  /**
   * Whether an account with these two names is free to take. When it answers
   * false the number is drawn again, a few times at most; when it cannot
   * answer, the last draw stands.
   */
  isFree?: (displayName: string, hashtag: string) => Promise<boolean>;
};

/**
 * The account a Google sign-in would make for a whole name: the last name as
 * its display name, the first name and a random number as its hashtag name,
 * and a random character on its card.
 */
export async function createGooglePreview(
  fullName: string,
  options: GooglePreviewOptions = {},
): Promise<GooglePreviewAccount> {
  const { random = Math.random, isFree } = options;
  const name = { name: fullName };

  let identity = googleAccountNames(name, randomGoogleNumber(random));
  if (isFree) {
    for (let attempt = 0; attempt < NUMBER_TRIES; attempt++) {
      identity = googleAccountNames(name, randomGoogleNumber(random));
      try {
        if (await isFree(identity.displayName, identity.hashtag)) break;
      } catch {
        break;
      }
    }
  }

  return { fullName: fullName.trim(), identity, card: previewCard(random) };
}

function tabStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Keeps the preview for this tab, so a reload shows the same account. */
export function saveGooglePreview(account: GooglePreviewAccount): void {
  try {
    tabStorage()?.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch {
    // A store that is full or refused only means the preview will not survive a reload.
  }
}

function isCard(value: unknown): value is PlayerCard {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    CARD_BODIES.includes(card.body as PlayerCard["body"]) &&
    CARD_HAIRS.includes(card.hair as PlayerCard["hair"]) &&
    CARD_SKINS.includes(card.skin as PlayerCard["skin"]) &&
    CARD_ARTS.includes(card.art as PlayerCard["art"]) &&
    Array.isArray(card.colors) &&
    card.colors.every((color) => MANA_COLORS.includes(color)) &&
    (card.flavor === null || typeof card.flavor === "string")
  );
}

function isAccount(value: unknown): value is GooglePreviewAccount {
  if (!value || typeof value !== "object") return false;
  const account = value as Record<string, unknown>;
  const identity = account.identity as Record<string, unknown> | undefined;
  return (
    typeof account.fullName === "string" &&
    Boolean(identity) &&
    typeof identity?.displayName === "string" &&
    typeof identity.hashtag === "string" &&
    typeof identity.accountId === "string" &&
    identity.accountId === `${identity.displayName}#${identity.hashtag}` &&
    isCard(account.card)
  );
}

/** The preview kept for this tab, or null when the tab has none or what it kept is no longer shaped like an account. */
export function loadGooglePreview(): GooglePreviewAccount | null {
  try {
    const raw = tabStorage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isAccount(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
