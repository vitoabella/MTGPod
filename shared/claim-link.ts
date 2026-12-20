/**
 * A personal link, which lets one account claim a roster name. It works once:
 * the claim that uses it is the end of it. It also works for a short time
 * only: CLAIM_LINK_MINUTES after it is made it stops working, so a link that
 * was sent by mistake, or never arrived, is not left lying around. A name has
 * one link at a time; each new link replaces the last.
 */

/** How many minutes a personal link works after it is made. */
export const CLAIM_LINK_MINUTES = 5;

/** True while a personal link made at `createdAt` still works at `now`. */
export function claimLinkOpen(createdAt: Date | null, now: Date): boolean {
  return createdAt !== null && now.getTime() - createdAt.getTime() < CLAIM_LINK_MINUTES * 60_000;
}
