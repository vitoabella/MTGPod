/**
 * Levels and titles. A person's experience is the trophy points of every roster
 * name they have claimed, in every pod, counted the way the trophy room counts
 * a player's points. Experience is the same for a person everywhere, so their
 * level is too: one level, per account, across every pod.
 *
 * The ladder is one small table. A new title is a new row.
 */
import type { PlayerProgress } from "./api";

/** How many experience points one level costs. */
export const POINTS_PER_LEVEL = 100;

/** One rung of the ladder: the first level that wears this title. */
export type TitleRung = {
  /** The first level of the rung, counting levels from 1. */
  from: number;
  title: string;
};

/**
 * The decided titles, in level order. Levels 40 and up are not decided yet, so
 * they keep the last rung's title. Adding a rung here is all a new title needs.
 */
export const TITLE_LADDER: readonly TitleRung[] = [
  { from: 1, title: "Precon Pilot" },
  { from: 10, title: "Netdecker" },
  { from: 20, title: "EDHRec Gamer" },
  { from: 30, title: "Scryfall Doomscroller" },
];

/** The level a person's experience reaches: 0 points is level 1, 2,300 points level 24. */
export function levelFor(experience: number): number {
  const points = Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0;
  return Math.floor(points / POINTS_PER_LEVEL) + 1;
}

/** The title a level wears. A level below 1 wears the first rung. */
export function titleFor(level: number): string {
  const value = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  let title = TITLE_LADDER[0]?.title ?? "";
  for (const rung of TITLE_LADDER) {
    if (value >= rung.from) title = rung.title;
  }
  return title;
}

/** How many more points the next level needs. A level always asks for the whole step. */
export function pointsToNextLevel(experience: number): number {
  const points = Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0;
  return POINTS_PER_LEVEL - (points % POINTS_PER_LEVEL);
}

/**
 * What an account is besides its experience: the facts its player card
 * prints beside the ones the level gives it.
 */
export type AccountFacts = {
  /** The account's IGN, the handle that tells players apart. */
  ign: string | null;
  /** The account's display name, the title of its player card. */
  displayName: string;
  /** The account's record over every pod it has a name in. */
  games: number;
  wins: number;
  /** How many trophies the account has earned over every pod. */
  trophies: number;
};

/**
 * What a claimed roster name carries about the person behind it: the handle,
 * the experience over every pod, the level and title that come with it, and
 * the facts of the player card.
 */
export function progressFor(experience: number, account: AccountFacts): PlayerProgress {
  const points = Number.isFinite(experience) ? Math.max(0, Math.floor(experience)) : 0;
  const level = levelFor(points);
  return {
    ign: account.ign,
    points,
    level,
    title: titleFor(level),
    toNextLevel: pointsToNextLevel(points),
    displayName: account.displayName,
    games: account.games,
    wins: account.wins,
    trophies: account.trophies,
  };
}
