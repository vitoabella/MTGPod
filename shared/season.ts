/**
 * Seasons are fixed on the calendar and are the same for every pod:
 * January to April, May to August, and September to December.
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
  /** First day of the season, YYYY-MM-DD. */
  startsOn: string;
  /** Last day of the season, YYYY-MM-DD. */
  endsOn: string;
  /** For example "Sep–Dec 2026". */
  label: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** The months of the year (0 to 11) on which a season starts. */
const SEASON_START_MONTHS = [0, 4, 8] as const;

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

/** The season that starts in the given month (0 to 11) of the year. */
export function seasonStartingIn(year: number, startMonth: number): Season {
  if (!(SEASON_START_MONTHS as readonly number[]).includes(startMonth)) {
    throw new RangeError(`No season starts in month ${startMonth}.`);
  }
  const endMonth = startMonth + 3;
  // Day zero of the following month is the last day of the ending month.
  const lastDay = new Date(Date.UTC(year, endMonth + 1, 0)).getUTCDate();
  return {
    id: `${year}-${pad(startMonth + 1)}`,
    startsOn: `${year}-${pad(startMonth + 1)}-01`,
    endsOn: `${year}-${pad(endMonth + 1)}-${pad(lastDay)}`,
    label: `${MONTHS[startMonth]}–${MONTHS[endMonth]} ${year}`,
  };
}

/** The season that contains a date given as YYYY-MM-DD. */
export function seasonForDate(isoDate: string): Season {
  if (!isIsoDate(isoDate)) throw new RangeError(`Not a calendar date: ${isoDate}`);
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  return seasonStartingIn(year, startMonthFor(month - 1));
}

const SEASON_ID = /^(\d{4})-(0[1-9])$/;

/** The season with the given id, such as "2026-09". */
export function seasonById(id: string): Season {
  const match = SEASON_ID.exec(id);
  if (!match) throw new RangeError(`Not a season id: ${id}`);
  return seasonStartingIn(Number(match[1]), Number(match[2]) - 1);
}

/** The season running at a moment, by the GMT+00 calendar. */
export function currentSeason(now: Date = new Date()): Season {
  return seasonStartingIn(now.getUTCFullYear(), startMonthFor(now.getUTCMonth()));
}

/**
 * Every season from the one containing the first date to the one containing
 * the last date, in either order. The seasons are returned newest first.
 */
export function seasonsBetween(firstIso: string, lastIso: string): Season[] {
  const first = seasonForDate(firstIso);
  const last = seasonForDate(lastIso);
  const newest = first.id > last.id ? first : last;
  const oldest = first.id > last.id ? last : first;

  const seasons: Season[] = [];
  let year = Number(oldest.id.slice(0, 4));
  let month = Number(oldest.id.slice(5, 7)) - 1;
  for (;;) {
    seasons.unshift(seasonStartingIn(year, month));
    if (year === Number(newest.id.slice(0, 4)) && month === Number(newest.id.slice(5, 7)) - 1) break;
    month += 4;
    if (month > 11) {
      month = 0;
      year += 1;
    }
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
