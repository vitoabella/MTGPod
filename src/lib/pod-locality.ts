/**
 * The locality on the settings page: the clocks a pod may keep, the browser's
 * own clock, and what a choice means right now. Pure values, so they can be
 * checked without a browser.
 */
import {
  DEFAULT_POD_TIME_ZONE,
  timeZoneChoices,
  timeZoneFrom,
  timeZoneLabel,
  timeZoneOffsetLabel,
  timeZoneOffsetMinutes,
  type TimeZoneChoice,
} from "@shared/time-zone";

/**
 * The clocks a pod may keep, by country, in the order the settings page lists
 * them. GMT+00 stands ahead of them, on its own.
 */
export const LOCALITY_CHOICES: readonly TimeZoneChoice[] = timeZoneChoices();

/** How the GMT+00 choice is named in the list. */
export const UNIVERSAL_TIME_LABEL = timeZoneLabel(DEFAULT_POD_TIME_ZONE);

/**
 * The clock this browser is set to, as a choice of the list, or null when it
 * cannot be read or is no clock the list offers.
 */
export function browserTimeZone(): string | null {
  try {
    const zone = timeZoneFrom(new Intl.DateTimeFormat().resolvedOptions().timeZone);
    return zone !== null && (zone === DEFAULT_POD_TIME_ZONE || LOCALITY_CHOICES.some((choice) => choice.id === zone))
      ? zone
      : null;
  } catch {
    return null;
  }
}

/**
 * How far a locality's clock stands from GMT+00 at a moment, as people write
 * it: "GMT+01" in an Amsterdam winter and "GMT+02" in its summer. The offset
 * follows the place's daylight saving changes, so it is read for "now".
 */
export function localityOffsetLabel(timeZone: string, now: Date = new Date()): string {
  return timeZoneOffsetLabel(timeZoneOffsetMinutes(now, timeZone));
}

/** The line under the list that says what the locality means right now. */
export function localityNote(timeZone: string, now: Date = new Date()): string {
  const clock = `${timeZoneLabel(timeZone)} · ${localityOffsetLabel(timeZone, now)} now.`;
  if (timeZone === DEFAULT_POD_TIME_ZONE) {
    return `${clock} Trophies that go by the time of day are judged on GMT+00. Seasons turn over at midnight GMT+00 for every pod, whatever its locality.`;
  }
  return `${clock} Trophies that go by the time of day are judged on this clock; seasons still turn over at midnight GMT+00.`;
}
