/**
 * The seasons the administrator set up, as the pages read them: which season
 * is running now and what look it wears, and how a season is named. A
 * season's number comes from the calendar in `shared/season.ts`: the
 * administrator decides only its look.
 */
import type { SeasonLook } from "@shared/api";
import { currentSeason, seasonById, seasonByNumber, type Season } from "@shared/season";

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

/** The season with the given id, or null when the id is not on the calendar. */
export function seasonOnCalendar(id: string): Season | null {
  try {
    return seasonById(id);
  } catch {
    return null;
  }
}

/** A season's number as the site names it, "Season 3", or null when the id is not on the calendar. */
export function seasonNumberTitle(id: string): string | null {
  const season = seasonOnCalendar(id);
  return season ? seasonNumberLabel(season.number) : null;
}

/** A season's name: its number and its dates, such as "Season 3 · Sep–Dec 2027". */
export function seasonTitle(season: Season): string {
  return `${seasonNumberLabel(season.number)} · ${season.label}`;
}

/** The season's name for an id, or the id itself when it is not on the calendar. */
export function seasonTitleForId(id: string): string {
  const season = seasonOnCalendar(id);
  return season ? seasonTitle(season) : id;
}

/**
 * The seasons around the one running now: so many before it, it, and so many
 * after, oldest first. These are the seasons the Admin page offers to set up.
 * Season 0 is the first there is, so fewer come before it when it runs.
 */
export function seasonsAround(now: Date, before = 2, after = 2): Season[] {
  const current = currentSeason(now);
  const list: Season[] = [];
  for (let number = Math.max(0, current.number - before); number <= current.number + after; number += 1) {
    list.push(seasonByNumber(number));
  }
  return list;
}
