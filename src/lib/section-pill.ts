/**
 * The floating outline's rules, kept pure so they can be checked without a
 * browser: which section of a long page is on screen, whether the page is long
 * enough to need an outline, where the outline hangs and when it may be drawn,
 * and where a pressed marker leaves its heading.
 *
 * A section is named by the id of its heading. The heading is the part a
 * visitor reads, so it is also the part a marker brings to the top and the
 * part that receives focus, and its name is what the marker is called.
 */

export type PageSection = {
  /** The id of the section's heading. */
  id: string;
  /** What the heading says: the marker's accessible name and its card's line. */
  label: string;
};

/** The four boards of a pod page, in the order they stand. */
export const POD_PAGE_SECTIONS = [
  { id: "pod-record-heading", label: "Pod record" },
  { id: "standings-heading", label: "Leaderboard" },
  { id: "games-heading", label: "Game history" },
  { id: "trophies-heading", label: "Trophy room" },
] as const satisfies readonly PageSection[];

/** The sections of a player's page, in the order they stand. */
export const PLAYER_PAGE_SECTIONS = [
  { id: "player-seasons-heading", label: "Seasons" },
  { id: "player-partners-heading", label: "Most shared table" },
  { id: "player-commanders-heading", label: "Commanders" },
  { id: "player-trophies-heading", label: "Trophy case" },
] as const satisfies readonly PageSection[];

/**
 * The sections of the pod settings, in the order they stand. The last two
 * exist only while this browser holds the pod's owner key, so the outline
 * leaves out any heading that is not on the page.
 */
export const POD_SETTINGS_SECTIONS = [
  { id: "details-heading", label: "Pod details" },
  { id: "look-heading", label: "The look" },
  { id: "players-heading", label: "Players" },
  { id: "claims-heading", label: "Claimed names" },
  { id: "account-heading", label: "Keep this pod safe" },
  { id: "members-heading", label: "Members" },
  { id: "owner-link-heading", label: "Owner link" },
  { id: "device-heading", label: "This browser" },
] as const satisfies readonly PageSection[];

/**
 * The sections of the Admin page, in the order they stand on it. The outline
 * leaves out any heading that is not on the page.
 */
export const ADMIN_PAGE_SECTIONS = [
  { id: "admin-overview-heading", label: "Overview" },
  { id: "admin-pods-heading", label: "Pods" },
  { id: "admin-announcement-heading", label: "Announcement" },
  { id: "admin-choices-heading", label: "Choices" },
  { id: "admin-fonts-heading", label: "Fonts" },
  { id: "admin-icons-heading", label: "Icons" },
  { id: "admin-seasons-heading", label: "Seasons" },
  { id: "admin-viewing-heading", label: "Viewing" },
  { id: "admin-administrators-heading", label: "Administrators" },
] as const satisfies readonly PageSection[];

/** The air between the top bar's lower edge and the outline that hangs from it. */
export const OUTLINE_GAP = 16;

/**
 * The distance from the top edge of the window at which the outline hangs. It
 * stands a step below the top bar, wherever the bar ends, so it never sits on
 * the bar's own controls; a page without a bar gets the corner itself. The bar
 * is not fixed, so this is the same line at every scroll position.
 */
export function outlineTop(barBottom: number | null, gap: number = OUTLINE_GAP): number {
  return barBottom === null ? gap : Math.round(barBottom) + gap;
}

/**
 * The width of the lane the outline keeps at the right edge of the window,
 * from its right offset to its left border.
 */
export const OUTLINE_LANE = 48;

/**
 * Whether the outline may be drawn while a part of the page that must stay
 * clear of it is where it is: the pod's cover, which carries the roster. It may
 * once that part has scrolled up past the outline's top edge, and at any time
 * when that part ends before the outline's lane, as the cover does on a wide
 * window.
 */
export function outlineClears(
  coveredBottom: number,
  coveredRight: number,
  top: number,
  laneLeft: number,
): boolean {
  return coveredBottom <= top || coveredRight <= laneLeft;
}

/** The line near the top of the window that a section must pass to be the one on screen. */
export const SECTION_LINE = 120;

/** How far below the top edge a pressed marker leaves its heading. */
export const SECTION_OFFSET = 12;

/**
 * The index of the section the page is showing: the last one whose top has
 * passed the reading line near the top of the window. Before the first section
 * reaches the line the page is still showing its first section, so the outline
 * always has one marker filled. An empty page has none.
 */
export function sectionOnScreen(
  tops: readonly number[],
  scrollTop: number,
  line: number = SECTION_LINE,
): number {
  if (tops.length === 0) return -1;
  const boundary = scrollTop + line;
  let shown = 0;
  for (let index = 0; index < tops.length; index += 1) {
    const top = tops[index];
    if (top !== undefined && top <= boundary) shown = index;
  }
  return shown;
}

/**
 * Whether the page is long enough to scroll, and so worth an outline. Browsers
 * round fractional layout sizes, so a page a single pixel taller than the
 * window is not treated as scrolling.
 */
export function pageScrolls(scrollHeight: number, viewportHeight: number): boolean {
  return scrollHeight - viewportHeight > 1;
}

/** Where the window should scroll to bring a heading at `top` to the reading position. */
export function sectionScrollTop(top: number, offset: number = SECTION_OFFSET): number {
  return Math.max(0, Math.round(top - offset));
}
