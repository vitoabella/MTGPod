/**
 * A pod's locality: the clock its trophies keep when they depend on the time
 * of day.
 *
 * A locality is an IANA time zone name, such as "Europe/Amsterdam", which
 * follows one place's clock through its daylight saving changes. A pod starts
 * on "UTC", the GMT+00 clock, and its owner picks another in the pod settings,
 * from a list by country: one choice for each country, and one more for each
 * of its clocks that keeps a different time.
 *
 * Seasons are never kept on this clock. They turn over at midnight GMT+00 for
 * every pod, wherever it plays (shared/season.ts).
 *
 * This file is shared by the API and the web app. The API checks and saves a
 * locality with `timeZoneFrom`; a rule for a trophy reads a moment on it with
 * `localClock`.
 */
import { LIMITS } from "./api";
import { COUNTRY_ZONES, SAME_TIME_AS } from "./time-zone-countries";

/** The locality every pod starts on: GMT+00. */
export const DEFAULT_POD_TIME_ZONE = "UTC";

/**
 * A time zone that names a place, the way the IANA list writes one: a region
 * and a place, such as "Europe/Amsterdam" or "Etc/GMT+5". A bare offset such
 * as "+02:00", which engines also accept as a time zone, names no place.
 */
const PLACE_NAME = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+$/;

function isAccepted(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * The clock of the locality list that a time zone keeps: itself when it is
 * one of the list's choices, and otherwise the choice that keeps the same
 * time there from 2026 on. A zone merged into a choice and a name an engine
 * spells the older way (Asia/Calcutta for Asia/Kolkata) both lead to that
 * choice.
 */
export function clockOf(timeZone: string): string {
  return SAME_TIME_AS[timeZone] ?? timeZone;
}

/** Every name the tables know, in lower case, with the clock it keeps. */
const KNOWN_NAMES = new Map<string, string>();
for (const [zone] of COUNTRY_ZONES) KNOWN_NAMES.set(zone.toLowerCase(), zone);
for (const [zone, clock] of Object.entries(SAME_TIME_AS)) KNOWN_NAMES.set(zone.toLowerCase(), clock);

/**
 * The locality a request names, or null when it names none. It must be a
 * place (see `PLACE_NAME`) or "UTC", whatever its case, and it must be a time
 * zone the runtime accepts, which leaves out a made-up name. A name the
 * tables know comes back as the clock that stands for it, spelled its own
 * way; any other place is taken as it was sent.
 */
export function timeZoneFrom(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name.length === 0 || name.length > LIMITS.podTimeZone) return null;
  if (name.toUpperCase() === DEFAULT_POD_TIME_ZONE) return DEFAULT_POD_TIME_ZONE;
  if (!PLACE_NAME.test(name)) return null;

  const known = KNOWN_NAMES.get(name.toLowerCase());
  if (known !== undefined) return known;
  return isAccepted(name) ? name : null;
}

/** True for GMT+00 and for each clock of the locality list. */
export function hasTimeZoneChoice(timeZone: string): boolean {
  return timeZone === DEFAULT_POD_TIME_ZONE || COUNTRY_ZONES.some(([zone]) => zone === timeZone);
}

export type LocalClock = {
  year: number;
  /** 1 to 12. */
  month: number;
  /** 1 to 31. */
  day: number;
  /** 0 to 23. */
  hour: number;
  minute: number;
  second: number;
  /** 0 for Sunday to 6 for Saturday, as `Date.getDay()` counts. */
  weekday: number;
};

// Reading a clock makes a formatter, which is costly to build, so each
// locality keeps the one made for it.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** What a time zone's clock reads at a moment, read back as if it were GMT+00. */
function wallClock(instant: Date, timeZone: string): { utc: number; clock: LocalClock } {
  const parts: Partial<Record<string, number>> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    const value = Number(part.value);
    if (part.type !== "literal" && Number.isFinite(value)) parts[part.type] = value;
  }

  const year = parts.year ?? 1970;
  const month = parts.month ?? 1;
  const day = parts.day ?? 1;
  const hour = parts.hour ?? 0;
  const minute = parts.minute ?? 0;
  const second = parts.second ?? 0;
  const utc = Date.UTC(year, month - 1, day, hour, minute, second);
  return {
    utc,
    clock: { year, month, day, hour, minute, second, weekday: new Date(utc).getUTCDay() },
  };
}

/**
 * What a time zone's clock reads at a moment: the wall-clock time a person
 * standing in that locality would see. A trophy that depends on the time of
 * day reads its hour, or the day a game fell on there, from this.
 */
export function localClock(instant: Date, timeZone: string): LocalClock {
  return wallClock(instant, timeZone).clock;
}

/**
 * How many minutes a time zone's clock stands east of GMT+00 at a moment, and
 * so follows the locality's daylight saving changes. Negative west of it; 0
 * for GMT+00 itself.
 */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  return Math.round((wallClock(instant, timeZone).utc - instant.getTime()) / 60_000);
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * An offset from GMT+00 as people write it: "GMT+00", "GMT-05", "GMT+05:30".
 * The minutes are left out when there are none.
 */
export function timeZoneOffsetLabel(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const whole = Math.abs(minutes);
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return `GMT${sign}${pad(hours)}${rest === 0 ? "" : `:${pad(rest)}`}`;
}

/** The place a time zone is named by: "Europe/Amsterdam" becomes "Amsterdam". */
export function timeZonePlace(timeZone: string): string {
  return timeZone.slice(timeZone.lastIndexOf("/") + 1).replace(/_/g, " ");
}

/** A country or territory's English name, from its ISO code, or the code itself. */
function countryNames(): { of(code: string): string } {
  try {
    const display = new Intl.DisplayNames(["en"], { type: "region" });
    return {
      of(code: string) {
        try {
          const name = display.of(code);
          return name === undefined || name === code ? code : name;
        } catch {
          return code;
        }
      },
    };
  } catch {
    return { of: (code: string) => code };
  }
}

export type TimeZoneChoice = {
  /** The time zone that stands for the clock, as it is saved. */
  id: string;
  label: string;
};

let choices: TimeZoneChoice[] | null = null;

/**
 * The clocks a pod may keep, by country or territory: one choice for each,
 * and one more for each of its clocks that keeps a different time from 2026
 * on (the United States has eight; most countries have one). A country with
 * one clock is named by the country alone, "Netherlands"; one with several
 * names the place of the clock too, "United States (New York)". The choices
 * are in the order the settings page lists them, by country. GMT+00 is left
 * out, as it stands on its own ahead of the list.
 */
export function timeZoneChoices(): readonly TimeZoneChoice[] {
  if (choices === null) {
    const names = countryNames();
    const clocks = new Map<string, number>();
    for (const [, code] of COUNTRY_ZONES) clocks.set(code, (clocks.get(code) ?? 0) + 1);
    choices = COUNTRY_ZONES.map(([zone, code]) => {
      const country = names.of(code);
      return { id: zone, label: clocks.get(code) === 1 ? country : `${country} (${timeZonePlace(zone)})` };
    });
    const order = new Intl.Collator("en");
    choices.sort((first, second) => order.compare(first.label, second.label));
  }
  return choices;
}

/**
 * A time zone as the locality list names it: by its country, and by its
 * place too when the country has several clocks. A zone that is not a
 * choice is named by the clock it keeps, and a zone the tables do not know
 * by its place. GMT+00 itself is named in full, as it stands for no country.
 */
export function timeZoneLabel(timeZone: string): string {
  if (timeZone === DEFAULT_POD_TIME_ZONE) return "Universal time (UTC)";
  const clock = clockOf(timeZone);
  return timeZoneChoices().find((choice) => choice.id === clock)?.label ?? timeZonePlace(timeZone);
}
