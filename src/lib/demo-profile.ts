/**
 * The demo pod's public profiles. Its claimed sample players already carry
 * sample account IDs, so each gets the profile an account would have at the
 * matching address under `/demo`, built from the same sample games and
 * trophies. Jordan has claimed nothing, so there is no profile for that name.
 */
import { DEFAULT_PLAYER_CARD } from "@shared/api";
import { normalizeAccountId, splitAccountId } from "@shared/account-name";
import { publicProfilePath, type PublicProfile } from "@shared/public-profile";
import { computePlayerOverview, recordOf } from "@shared/stats";

import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD } from "@/lib/demo";

const DEMO_PROFILES = new Map<string, PublicProfile>();

/**
 * What three of the demo's sample accounts chose in Settings, so the demo
 * shows each state a profile can be in. Its visitor is never signed in, so a
 * profile open only to its pods is closed to them.
 */
const DEMO_CLOSED_PROFILES = new Set(["maya#meren"]);
const DEMO_HIDDEN_PODS = new Set(["priya#the_archivist"]);
const DEMO_PRIVATE_STATS = new Set(["theo#rhys"]);

for (const player of DEMO_PLAYERS) {
  const progress = player.progress;
  if (!progress?.accountId) continue;
  const parts = splitAccountId(progress.accountId);
  if (!parts) continue;

  // The demo pod is the only pod these accounts have a name in, so the record
  // of a lifetime and the record in the pod are the same.
  const record = recordOf(computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES));
  const accountId = progress.accountId;
  const key = normalizeAccountId(accountId);
  const hiddenStats = DEMO_PRIVATE_STATS.has(key);
  const hiddenPods = DEMO_HIDDEN_PODS.has(key);
  DEMO_PROFILES.set(key, {
    identity: {
      displayName: parts.displayName,
      hashtag: parts.hashtag,
      accountId,
    },
    progress,
    card: player.card ?? DEFAULT_PLAYER_CARD,
    totals: record,
    extendedStats: !hiddenStats,
    podsShown: !hiddenPods,
    // As the API does for a visitor who may not see them, a pod comes without
    // its record, or not at all.
    pods: hiddenPods
      ? []
      : [{ pod: DEMO_POD, player, players: DEMO_PLAYERS, record: hiddenStats ? null : record }],
  });
}

/** The demo public profile at an address's two names, matched ignoring case. */
export function demoPublicProfile(displayName: string, hashtag: string): PublicProfile | null {
  return DEMO_PROFILES.get(normalizeAccountId(`${displayName}#${hashtag}`)) ?? null;
}

/** True when the visitor of the demo, who is never signed in, may open this demo profile. */
export function demoProfileIsOpen(displayName: string, hashtag: string): boolean {
  return !DEMO_CLOSED_PROFILES.has(normalizeAccountId(`${displayName}#${hashtag}`));
}

/** The demo pod's public profile address for an account's two names. */
export function demoPublicProfilePath(displayName: string, hashtag: string): string {
  return publicProfilePath(displayName, hashtag, "/demo/u");
}
