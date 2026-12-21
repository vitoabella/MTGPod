/**
 * Turning calendar seasons (`shared/season.ts`) into what the pod page shows:
 * the switcher's options, the default season, and the countdown in the pod band.
 */
import { ALL_SEASONS } from "@shared/api";
import { currentSeason, seasonById, seasonEndsAt, seasonForDate, type Season } from "@shared/season";

import { seasonTitle } from "@/lib/season-look";

export type SeasonOption = {
  id: string;
  /** The calendar season. Null for All time, which covers every season together. */
  season: Season | null;
  label: string;
};

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

/** What the choice covering every season together is called. */
export const ALL_TIME_LABEL = "All time";

/**
 * The switcher's options: All time first when it is offered, then the pod's
 * seasons newest first, each named by its number and its dates. With
 * `allTime`, a choice named "All time" stands for every season together,
 * pinned at the top of the list.
 */
export function seasonOptions(ids: readonly string[], options: { allTime?: boolean } = {}): SeasonOption[] {
  const seen = new Set<string>();
  const list: SeasonOption[] = [];
  if (options.allTime) list.push({ id: ALL_SEASONS, season: null, label: ALL_TIME_LABEL });
  for (const id of ids) {
    if (seen.has(id) || id === ALL_SEASONS) continue;
    seen.add(id);
    const season = seasonByIdOrNull(id);
    if (season) list.push({ id: season.id, season, label: seasonTitle(season) });
  }
  return list;
}

/** True for the choice that covers every season together, rather than one season. */
export function isAllTime(id: string | null | undefined): boolean {
  return id === ALL_SEASONS;
}

export function seasonByIdOrNull(id: string): Season | null {
  try {
    return seasonById(id);
  } catch {
    return null;
  }
}

export function seasonLabel(id: string): string {
  return seasonByIdOrNull(id)?.label ?? id;
}

/** The season a date belongs to, or null when the date is not a calendar date. */
export function seasonIdForDate(isoDate: string): string | null {
  try {
    return seasonForDate(isoDate).id;
  } catch {
    return null;
  }
}

/**
 * A season's number on the calendar: 0 for 2026, 1 for the season that starts
 * in January 2027, and so on, whatever a pod's own history holds. Null when
 * the id is not a season.
 */
export function seasonNumber(seasonId: string): number | null {
  return seasonByIdOrNull(seasonId)?.number ?? null;
}

/**
 * The season the page opens on: the current one when the pod has it, otherwise
 * the most recent season the pod has. The API guarantees the current season is
 * always among the pod's seasons.
 */
export function defaultSeasonId(ids: readonly string[], now: Date = new Date()): string {
  const current = currentSeason(now).id;
  if (ids.includes(current)) return current;
  for (const id of ids) {
    if (seasonByIdOrNull(id)) return id;
  }
  return current;
}

export type Countdown = {
  ended: boolean;
  /** Whole days, hours, minutes and seconds left. All zero once ended. */
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

/**
 * Time left in a season, measured to midnight GMT+00 after its last day. It
 * is the same on every visitor's clock, as the calendar never changes: the
 * countdown ends when the season does, wherever the page is open.
 */
export function seasonCountdown(season: Season, now: Date = new Date()): Countdown {
  const remaining = Math.max(0, seasonEndsAt(season).getTime() - now.getTime());
  const totalSeconds = Math.floor(remaining / 1000);
  return {
    ended: remaining <= 0,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

/**
 * The countdown as arcade segments. Seconds are left out for reduced motion,
 * where the band should not redraw every second.
 */
export function countdownText(countdown: Countdown, options: { seconds?: boolean } = {}): string {
  const showSeconds = options.seconds ?? true;
  if (countdown.ended) return "Season ended";
  const head = `${pad(countdown.days)}d ${pad(countdown.hours)}h ${pad(countdown.minutes)}m`;
  return showSeconds ? `${head} ${pad(countdown.seconds)}s` : head;
}

/** The three parts of the countdown, padded for the cell layout. */
export function countdownSegments(
  countdown: Countdown,
  options: { seconds?: boolean } = {},
): { value: string; unit: string }[] {
  const segments = [
    { value: pad(countdown.days), unit: "days" },
    { value: pad(countdown.hours), unit: "hrs" },
    { value: pad(countdown.minutes), unit: "min" },
  ];
  if (options.seconds ?? true) segments.push({ value: pad(countdown.seconds), unit: "sec" });
  return segments;
}

/** `1 game`, `3 games`. */
export function gameCountLabel(count: number): string {
  return `${count} ${count === 1 ? "game" : "games"}`;
}
