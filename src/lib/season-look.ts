/**
 * The seasons the administrator set up, as the pages read them: which season
 * is running now and what look it wears, and how a season is named once it
 * has a number. The calendar itself stays in `shared/season.ts`.
 */
import type { SeasonLook } from "@shared/api";
import { currentSeason, seasonStartingIn, type Season } from "@shared/season";

/** The setup of one season by its id, or null when the administrator has not set that season up. */
export function seasonLookOf(seasons: readonly SeasonLook[], id: string): SeasonLook | null {
  return seasons.find((season) => season.id === id) ?? null;
}

/** The look of the season running now, or null while that season has not been set up. */
export function currentSeasonLook(seasons: readonly SeasonLook[], now: Date = new Date()): SeasonLook | null {
  return seasonLookOf(seasons, currentSeason(now).id);
}

/** A season's number as the site names it: "Season 3". */
export function seasonNumberLabel(number: number): string {
  return `Season ${number}`;
}

/** A season's number as the site names it, "Season 3", or null when it has none. */
export function seasonNumberTitle(seasons: readonly SeasonLook[], id: string): string | null {
  const look = seasonLookOf(seasons, id);
  return look ? seasonNumberLabel(look.number) : null;
}

/**
 * A season's name with its number when it has one, "Season 3 · Sep–Dec 2026",
 * or its calendar name alone, "Sep–Dec 2026", when it has none.
 */
export function seasonTitle(season: Season, seasons: readonly SeasonLook[]): string {
  const look = seasonLookOf(seasons, season.id);
  return look ? `${seasonNumberLabel(look.number)} · ${season.label}` : season.label;
}

/** The season's title for an id, or the id itself when it is not on the calendar. */
export function seasonTitleForId(id: string, seasons: readonly SeasonLook[], labelOf: (id: string) => string): string {
  const look = seasonLookOf(seasons, id);
  return look ? `${seasonNumberLabel(look.number)} · ${labelOf(id)}` : labelOf(id);
}

/** The next number a season may take: one more than the highest number in use, or 1. */
export function nextSeasonNumber(seasons: readonly SeasonLook[]): number {
  return seasons.reduce((highest, season) => Math.max(highest, season.number), 0) + 1;
}

/**
 * The seasons around the one running now: so many before it, it, and so many
 * after, oldest first. These are the seasons the Admin page offers to set up.
 */
export function seasonsAround(now: Date, before = 2, after = 2): Season[] {
  const current = currentSeason(now);
  const startMonth = Number(current.id.slice(5, 7)) - 1;
  const year = Number(current.id.slice(0, 4));
  const list: Season[] = [];
  for (let step = -before; step <= after; step += 1) {
    let month = startMonth + step * 4;
    let seasonYear = year;
    while (month < 0) {
      month += 12;
      seasonYear -= 1;
    }
    while (month > 11) {
      month -= 12;
      seasonYear += 1;
    }
    list.push(seasonStartingIn(seasonYear, month));
  }
  return list;
}
