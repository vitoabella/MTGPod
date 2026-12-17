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
 * The demo account that keeps its extended stats to itself, so the demo shows
 * a profile with them and one without. Its visitor is never signed in, so
 * "only me" and "my pods" read the same here.
 */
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
  const hidden = DEMO_PRIVATE_STATS.has(normalizeAccountId(accountId));
  DEMO_PROFILES.set(normalizeAccountId(accountId), {
    identity: {
      displayName: parts.displayName,
      hashtag: parts.hashtag,
      accountId,
    },
    progress,
    card: player.card ?? DEFAULT_PLAYER_CARD,
    totals: record,
    extendedStats: !hidden,
    // As the API does for a visitor who may not see them, the pod comes without its record.
    pods: [{ pod: DEMO_POD, player, players: DEMO_PLAYERS, record: hidden ? null : record }],
  });
}

/** The demo public profile at an address's two names, matched ignoring case. */
export function demoPublicProfile(displayName: string, hashtag: string): PublicProfile | null {
  return DEMO_PROFILES.get(normalizeAccountId(`${displayName}#${hashtag}`)) ?? null;
}

/** The demo pod's public profile address for an account's two names. */
export function demoPublicProfilePath(displayName: string, hashtag: string): string {
  return publicProfilePath(displayName, hashtag, "/demo/u");
}
