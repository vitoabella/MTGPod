/**
 * The top bar's own links: the site's map. They stand after the wordmark and
 * are the same on every page, so a reader learns them once. The board of pods
 * is named for everyone. The two screens that are not built yet are named for
 * an account only, and each leads to a screen that says it is not open yet.
 *
 * The bar carries no links to a page's own sections: that is the work of the
 * floating outline and of the trail.
 */
import { PODS_BOARD_NAME } from "@/lib/leaderboard-view";

/** Where the board of pods lives, for a visitor and for an account alike. */
export const BOARD_PATH = "/leaderboard";

/** The waiting-room mini-games, which are not open yet. */
export const MINI_GAMES_PATH = "/mini-games";

/** Where a problem will be reported and an idea suggested, which is not open yet. */
export const REPORT_SUGGEST_PATH = "/feedback";

export type SiteLink = {
  /** Where the link leads. */
  to: string;
  /** What the bar prints. */
  label: string;
  /** True for a link that only an account sees. */
  accountOnly: boolean;
};

/** What a screen that is not built yet says: its name, and what will stand there. */
export type NotOpenYetScreen = {
  title: string;
  note: string;
};

/** The printed tag each of these screens wears beside its title. */
export const NOT_OPEN_YET_TAG = "Not open yet";

/** The screens that are not built yet, by the address each lives at. */
export const NOT_OPEN_YET: Readonly<Record<string, NotOpenYetScreen>> = {
  [MINI_GAMES_PATH]: {
    title: "Mini-games",
    note: "Small games for a pod to play while it waits for a game to start.",
  },
  [REPORT_SUGGEST_PATH]: {
    title: "Report / Suggest",
    note: "A place to report a problem you have met on MTGPod, or to suggest something it should do.",
  },
};

/** The bar's links, in the order they stand after the wordmark. */
export const SITE_LINKS: readonly SiteLink[] = [
  { to: BOARD_PATH, label: PODS_BOARD_NAME, accountOnly: false },
  { to: MINI_GAMES_PATH, label: "Mini-games", accountOnly: true },
  { to: REPORT_SUGGEST_PATH, label: "Report / Suggest", accountOnly: true },
];

/** The links the bar draws: all of them for an account, and the public ones for a visitor. */
export function siteLinksFor(signedIn: boolean): readonly SiteLink[] {
  return SITE_LINKS.filter((link) => signedIn || !link.accountOnly);
}

/**
 * Whether the bar marks a link as the page on screen. The board is also an
 * account's home, so for an account its link is marked at `/` as well; for a
 * visitor, `/` is the front door, which is another page.
 */
export function siteLinkIsCurrent(link: SiteLink, pathname: string, signedIn: boolean): boolean {
  if (link.to === BOARD_PATH) return pathname === BOARD_PATH || (signedIn && pathname === "/");
  return pathname === link.to;
}
