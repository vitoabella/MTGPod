/**
 * How the health figures of the Admin page are put into words: how long the
 * server has been running and how long a request took. Pure, so the words
 * can be checked without a browser.
 */

/** A length of time in words, with the two largest units that matter: "3 days 4 hours", "2 hours 5 minutes", "4 minutes", "9 seconds". */
export function formatUptime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const days = Math.floor(whole / 86_400);
  const hours = Math.floor((whole % 86_400) / 3_600);
  const minutes = Math.floor((whole % 3_600) / 60);
  const secs = whole % 60;

  const unit = (count: number, singular: string) => (count === 1 ? `1 ${singular}` : `${count} ${singular}s`);
  if (days > 0) return [unit(days, "day"), unit(hours, "hour")].join(" ");
  if (hours > 0) return [unit(hours, "hour"), unit(minutes, "minute")].join(" ");
  if (minutes > 0) return unit(minutes, "minute");
  return unit(secs, "second");
}

/** A duration in milliseconds, without a needless decimal: "12 ms", "1.4 s", "2 min 5 s". */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${Math.round(seconds % 60)} s`;
}
