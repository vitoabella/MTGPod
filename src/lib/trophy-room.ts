/**
 * The trophy room's two densities. Fewer than ten earned trophies stand in full
 * glory with their plaques; ten or more stand as icons alone. The visitor may
 * override the choice, and this browser remembers it.
 */

export type TrophyDensity = "details" | "icons";

/** From this many earned trophies the shelf shows icons alone. */
export const TROPHY_DETAILS_LIMIT = 10;

export const TROPHY_DENSITY_KEY = "mtgpod:trophy-density";

/** The density a shelf of this many earned trophies uses when nobody has chosen. */
export function densityFor(earnedCount: number): TrophyDensity {
  return earnedCount < TROPHY_DETAILS_LIMIT ? "details" : "icons";
}

/** The visitor's remembered choice, or the rule for this many trophies. */
export function resolveDensity(earnedCount: number, preference: TrophyDensity | null): TrophyDensity {
  return preference ?? densityFor(earnedCount);
}

export function otherDensity(density: TrophyDensity): TrophyDensity {
  return density === "details" ? "icons" : "details";
}

/** The switch's words: what pressing it shows. */
export function densitySwitchLabel(current: TrophyDensity): string {
  return current === "details" ? "Icons only" : "Show details";
}

/** A stored choice, or null when none was made or the browser refuses storage. */
export function readDensityPreference(storage: Pick<Storage, "getItem"> | null): TrophyDensity | null {
  if (!storage) return null;
  try {
    const stored = storage.getItem(TROPHY_DENSITY_KEY);
    return stored === "details" || stored === "icons" ? stored : null;
  } catch {
    return null;
  }
}

export function writeDensityPreference(storage: Pick<Storage, "setItem"> | null, density: TrophyDensity): void {
  if (!storage) return;
  try {
    storage.setItem(TROPHY_DENSITY_KEY, density);
  } catch {
    // A browser that will not remember the choice simply does not.
  }
}

/** How many earned trophies a set of showcase items holds. */
export function earnedCount(items: readonly { earned: boolean }[]): number {
  return items.filter((item) => item.earned).length;
}
