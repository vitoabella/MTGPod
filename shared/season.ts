/**
 * Seasons are fixed on the calendar, are the same for every pod, and each has
 * its number:
 *
 * - Season 0 is the whole of 2026, the history kept before the site's first
 *   season. Every date before 1 January 2027 belongs to it, so a game dated
 *   earlier than 2026 is filed there too.
 * - Season 1 begins on 1 January 2027. From there each season lasts four
 *   months: January to April, May to August, and September to December.
 *
 * The calendar is kept on GMT+00. A season turns over at midnight GMT+00, so
 * the countdown on a pod's page reaches zero at the same moment everywhere,
 * whatever clock the server or the browser is set to and whatever locality
 * the pod keeps for its trophies (shared/time-zone.ts).
 *
 * This file is shared by the API and the web app, so both always agree on
 * which season a date belongs to.
 */
export type Season = {
  /** The season's first month as YYYY-MM. This is also the season's id. */
  id: string;
  /** The season's number: 0 for 2026, then one more for each season since. */
  number: number;
  /** First day of the season, YYYY-MM-DD. */
  startsOn: string;
  /** Last day of the season, YYYY-MM-DD. */
  endsOn: string;
  /** For example "2026" or "Jan–Apr 2027". */
  label: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** The months of the year (0 to 11) on which a season of four months starts. */
const SEASON_START_MONTHS = [0, 4, 8] as const;

/** The year of Season 0, which is all that year holds. */
const SEASON_ZERO_YEAR = 2026;

/** The year Season 1 starts in. */
const FIRST_NUMBERED_YEAR = SEASON_ZERO_YEAR + 1;

/** Season 0: the whole of 2026, and everything older. */
export const SEASON_ZERO: Season = {
  id: `${SEASON_ZERO_YEAR}-01`,
  number: 0,
  startsOn: `${SEASON_ZERO_YEAR}-01-01`,
  endsOn: `${SEASON_ZERO_YEAR}-12-31`,
  label: String(SEASON_ZERO_YEAR),
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (value: number) => String(value).padStart(2, "0");

/** True when the text is a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function startMonthFor(month: number): number {
  if (month < 4) return 0;
  if (month < 8) return 4;
  return 8;
}

function isSeasonStartMonth(month: number): boolean {
  return (SEASON_START_MONTHS as readonly number[]).includes(month);
}

/** The season that starts in the given month (0 to 11) of the year. Season 0 is the season that starts in January 2026. */
export function seasonStartingIn(year: number, startMonth: number): Season {
  if (year === SEASON_ZERO_YEAR && startMonth === 0) return SEASON_ZERO;
  if (year < FIRST_NUMBERED_YEAR || !isSeasonStartMonth(startMonth)) {
    throw new RangeError(`No season starts in month ${startMonth} of ${year}.`);
  }
  const endMonth = startMonth + 3;
  // Day zero of the following month is the last day of the ending month.
  const lastDay = new Date(Date.UTC(year, endMonth + 1, 0)).getUTCDate();
  return {
    id: `${year}-${pad(startMonth + 1)}`,
    number: seasonNumberFor(year, startMonth),
    startsOn: `${year}-${pad(startMonth + 1)}-01`,
    endsOn: `${year}-${pad(endMonth + 1)}-${pad(lastDay)}`,
    label: `${MONTHS[startMonth]}–${MONTHS[endMonth]} ${year}`,
  };
}

function seasonNumberFor(year: number, startMonth: number): number {
  return 1 + (year - FIRST_NUMBERED_YEAR) * SEASON_START_MONTHS.length + (SEASON_START_MONTHS as readonly number[]).indexOf(startMonth);
}

/** The season that contains a date given as YYYY-MM-DD. Every date before Season 1 belongs to Season 0. */
export function seasonForDate(isoDate: string): Season {
  if (!isIsoDate(isoDate)) throw new RangeError(`Not a calendar date: ${isoDate}`);
  // Dates are written YYYY-MM-DD, so they compare in calendar order.
  if (isoDate <= SEASON_ZERO.endsOn) return SEASON_ZERO;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  return seasonStartingIn(year, startMonthFor(month - 1));
}

const SEASON_ID = /^(\d{4})-(0[1-9])$/;

/**
 * Whether a game played on this day can earn trophies and the points they
 * count for. Season 0 keeps the games played before the site's first season
 * and earns nothing from them: trophies are earned from Season 1 on, by
 * games played in it or a later season. A day that is not a calendar date
 * earns nothing.
 */
export function earnsTrophies(isoDate: string): boolean {
  try {
    return seasonForDate(isoDate).number >= 1;
  } catch {
    return false;
  }
}

/** The season with the given id, such as "2027-05". */
export function seasonById(id: string): Season {
  const match = SEASON_ID.exec(id);
  if (!match) throw new RangeError(`Not a season id: ${id}`);
  return seasonStartingIn(Number(match[1]), Number(match[2]) - 1);
}

/** The season with the given number: 0 for 2026, 1 for the season that starts in January 2027, and so on. */
export function seasonByNumber(number: number): Season {
  if (!Number.isInteger(number) || number < 0) throw new RangeError(`Not a season number: ${number}`);
  if (number === 0) return SEASON_ZERO;
  const seasonsPerYear = SEASON_START_MONTHS.length;
  const index = number - 1;
  return seasonStartingIn(FIRST_NUMBERED_YEAR + Math.floor(index / seasonsPerYear), SEASON_START_MONTHS[index % seasonsPerYear]);
}

/** The season after this one on the calendar. */
export function nextSeason(season: Season): Season {
  return seasonByNumber(season.number + 1);
}

/** The season before this one on the calendar, or null for Season 0, which is the first. */
export function previousSeason(season: Season): Season | null {
  return season.number === 0 ? null : seasonByNumber(season.number - 1);
}

/** The season running at a moment, by the GMT+00 calendar. */
export function currentSeason(now: Date = new Date()): Season {
  return seasonForDate(`${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`);
}

/**
 * Every season from the one containing the first date to the one containing
 * the last date, newest first.
 */
export function seasonsBetween(firstIso: string, lastIso: string): Season[] {
  const first = seasonForDate(firstIso);
  const last = seasonForDate(lastIso);
  const newest = Math.max(first.number, last.number);
  const oldest = Math.min(first.number, last.number);

  const seasons: Season[] = [];
  for (let number = newest; number >= oldest; number -= 1) {
    seasons.push(seasonByNumber(number));
  }
  return seasons;
}

function utcMidnightAfter(isoDate: string, days: number): Date {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  return new Date(Date.UTC(year, month - 1, day + days, 0, 0, 0, 0));
}

/** The moment a season begins: midnight GMT+00 on its first day. */
export function seasonStartsAt(season: Season): Date {
  return utcMidnightAfter(season.startsOn, 0);
}

/** The moment a season ends: midnight GMT+00 at the start of the day after its last. */
export function seasonEndsAt(season: Season): Date {
  return utcMidnightAfter(season.endsOn, 1);
}
