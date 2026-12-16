/**
 * Awarding trophies and reading their state. The rules themselves live in
 * shared/trophy-rules.ts; this file turns them into stored awards and points.
 */
import type {
  GameAward,
  LeaderboardEntry,
  LeaderboardResponse,
  PodTrophiesResponse,
  TrophyAwardEvent,
  TrophyState,
} from "../shared/api";
import { LIMITS } from "../shared/api";
import { currentSeason, seasonEndsAt } from "../shared/season";
import { BUILT_TROPHIES, trophyById } from "../shared/trophies";
import {
  gameThatCompletedTier,
  supportedTier,
  type TrophyRuleGame,
  type TrophyRulePlayer,
} from "../shared/trophy-rules";
import type { AwardInput, StoredAward, StoredGame, StoredPlayer, StoredPod, Store } from "./store";
import { buildPodSummary, commanderIdsInGames } from "./views";

const TROPHY_ORDER = new Map(BUILT_TROPHIES.map((trophy, index) => [trophy.id, index]));

function trophyPoints(trophyId: string, tier: number): number {
  if (tier < 0) return 0;
  return trophyById(trophyId)?.tiers[tier]?.points ?? 0;
}

function ownerKeyOf(playerId: string | null): string {
  return playerId === null ? "pod" : `player:${playerId}`;
}

/** Turns stored games into the small shape the rules need, with cached colors. */
export async function ruleGames(
  store: Pick<Store, "commandersByIds">,
  games: readonly StoredGame[],
): Promise<TrophyRuleGame[]> {
  const cards = new Map(
    (await store.commandersByIds([...new Set(commanderIdsInGames(games))])).map((card) => [
      card.id,
      card,
    ]),
  );

  return games.map((game) => ({
    id: game.id,
    playedOn: game.playedOn,
    createdAt: game.createdAt.toISOString(),
    winnerId: game.winnerId,
    table: game.table.map((seat) => ({
      playerId: seat.playerId,
      commander: seat.commanderCardId
        ? {
            id: seat.commanderCardId,
            colorIdentity: cards.get(seat.commanderCardId)?.colorIdentity ?? [],
          }
        : null,
    })),
    flavor: game.flavor,
    howWon: game.howWon,
    oneSidedness: game.oneSidedness,
    turnCount: game.turnCount,
  }));
}

function ruleRoster(roster: readonly StoredPlayer[]): TrophyRulePlayer[] {
  return roster.map((player) => ({ id: player.id }));
}

function ownersOf(trophyId: string, roster: readonly StoredPlayer[]): (string | null)[] {
  const trophy = trophyById(trophyId);
  if (!trophy || trophy.owner === "pod") return [null];
  return roster.map((player) => player.id);
}

function sortAwards(awards: StoredAward[], roster: readonly StoredPlayer[]): StoredAward[] {
  const playerOrder = new Map(roster.map((player, index) => [player.id, index]));
  return [...awards].sort(
    (first, second) =>
      (TROPHY_ORDER.get(first.trophyId) ?? Number.MAX_SAFE_INTEGER) -
        (TROPHY_ORDER.get(second.trophyId) ?? Number.MAX_SAFE_INTEGER) ||
      (first.owner === second.owner ? 0 : first.owner === "pod" ? -1 : 1) ||
      (playerOrder.get(first.playerId ?? "") ?? 0) - (playerOrder.get(second.playerId ?? "") ?? 0),
  );
}

/** Awards every step the games support, keeping the highest step per owner. */
async function awardAll(
  store: Store,
  pod: StoredPod,
  roster: StoredPlayer[],
  storedGames: StoredGame[],
  archive: boolean,
  now: Date,
): Promise<void> {
  const disabled = new Set(pod.disabledTrophies);
  const games = await ruleGames(store, storedGames);
  const rulePlayers = ruleRoster(roster);
  const gamesById = new Map(storedGames.map((game) => [game.id, game]));

  for (const trophy of BUILT_TROPHIES) {
    if (disabled.has(trophy.id)) continue;

    for (const playerId of ownersOf(trophy.id, roster)) {
      const tier = supportedTier(trophy.id, playerId, rulePlayers, games);
      if (tier < 0) continue;

      const gameId = gameThatCompletedTier(trophy.id, playerId, rulePlayers, games, tier);
      const game = gameId ? gamesById.get(gameId) : undefined;
      // Archived steps happened when their game was recorded, not today.
      const earnedAt = archive && game ? game.createdAt : now;
      const firstGameId = gameThatCompletedTier(trophy.id, playerId, rulePlayers, games, 0);
      const firstGame = firstGameId ? gamesById.get(firstGameId) : undefined;
      const firstEarnedAt = archive && firstGame ? firstGame.createdAt : earnedAt;

      await store.awardStep({
        podId: pod.id,
        trophyId: trophy.id,
        owner: trophy.owner,
        playerId,
        ownerKey: ownerKeyOf(playerId),
        tier,
        gameId,
        firstEarnedAt,
        earnedAt,
        fromArchive: archive,
      });
    }
  }
}

/**
 * The first time trophies are worked out for a pod: award what its existing
 * games earned, then start counting. A pod without games simply starts now,
 * so its first game is awarded live.
 */
export async function ensureTrophiesStarted(
  store: Store,
  pod: StoredPod,
  now: Date,
): Promise<StoredPod> {
  if (pod.trophiesStartedAt !== null) return pod;

  const games = await store.listGames(pod.id);
  const roster = games.length > 0 ? await store.listPlayers(pod.id) : [];
  if (games.length > 0) await awardAll(store, pod, roster, games, true, now);

  return (await store.markTrophiesStarted(pod.id, now)) ?? pod;
}

function awardEvent(award: StoredAward): TrophyAwardEvent {
  return {
    id: award.id,
    trophyId: award.trophyId,
    owner: award.owner,
    playerId: award.playerId,
    tier: award.tier,
    points: trophyPoints(award.trophyId, award.tier),
    gameId: award.gameId ?? "",
    earnedAt: award.earnedAt.toISOString(),
    fromArchive: award.fromArchive,
  };
}

/**
 * Raises every trophy the games now support above what is already earned.
 * Returns only the awards that changed, in definition order (pod first).
 */
export async function awardNewTrophies(
  store: Store,
  pod: StoredPod,
  now: Date,
): Promise<TrophyAwardEvent[]> {
  const storedGames = await store.listGames(pod.id);
  const roster = await store.listPlayers(pod.id);
  const games = await ruleGames(store, storedGames);
  const rulePlayers = ruleRoster(roster);
  const disabled = new Set(pod.disabledTrophies);
  const existing = new Map(
    (await store.listAwards(pod.id)).map(
      (award) => [`${award.trophyId}|${award.ownerKey}`, award] as const,
    ),
  );
  const events: TrophyAwardEvent[] = [];

  for (const trophy of BUILT_TROPHIES) {
    if (disabled.has(trophy.id)) continue;

    for (const playerId of ownersOf(trophy.id, roster)) {
      const ownerKey = ownerKeyOf(playerId);
      const supported = supportedTier(trophy.id, playerId, rulePlayers, games);
      if (supported < 0) continue;

      const current = existing.get(`${trophy.id}|${ownerKey}`);
      if (current && current.tier >= supported) continue;

      const gameId = gameThatCompletedTier(trophy.id, playerId, rulePlayers, games, supported);
      if (!gameId) continue;

      const input: AwardInput = {
        podId: pod.id,
        trophyId: trophy.id,
        owner: trophy.owner,
        playerId,
        ownerKey,
        tier: supported,
        gameId,
        earnedAt: now,
        fromArchive: false,
      };
      const result = await store.awardStep(input);
      if (result.changed) events.push(awardEvent(result.award));
    }
  }

  return events;
}

/** The current trophy states and points for a pod. */
export async function computePodTrophies(
  store: Store,
  podInput: StoredPod,
  now: Date,
): Promise<PodTrophiesResponse> {
  const pod = await ensureTrophiesStarted(store, podInput, now);
  const roster = await store.listPlayers(pod.id);
  const games = await ruleGames(store, await store.listGames(pod.id));
  const rulePlayers = ruleRoster(roster);
  const disabled = new Set(pod.disabledTrophies);
  const awards = sortAwards(await store.listAwards(pod.id), roster);

  const states: TrophyState[] = [];
  const playerPoints: Record<string, number> = {};
  let podPoints = 0;

  for (const award of awards) {
    const trophy = trophyById(award.trophyId);
    if (!trophy) continue;

    const supported = supportedTier(trophy.id, award.playerId, rulePlayers, games);
    const effectiveTier = Math.min(award.tier, supported);
    const points =
      disabled.has(trophy.id) || effectiveTier < 0 ? 0 : trophyPoints(trophy.id, effectiveTier);

    states.push({
      trophyId: award.trophyId,
      owner: award.owner,
      playerId: award.playerId,
      tier: award.tier,
      points,
      // The state shows when the trophy was first earned, not its latest raise.
      earnedAt: award.firstEarnedAt.toISOString(),
      fromArchive: award.fromArchive,
    });

    if (award.owner === "pod") {
      podPoints += points;
    } else if (award.playerId) {
      playerPoints[award.playerId] = (playerPoints[award.playerId] ?? 0) + points;
    }
  }

  // Only players with points are listed.
  for (const [playerId, points] of Object.entries(playerPoints)) {
    if (points === 0) delete playerPoints[playerId];
  }

  return {
    trophies: [...BUILT_TROPHIES],
    awards: states,
    disabled: [...pod.disabledTrophies],
    points: { pod: podPoints, players: playerPoints },
    rarity: await store.countPodsHoldingTrophies(LIMITS.rankedPodGames),
  };
}

/** GameRecord.awards: the steps each of these games completed. */
export async function gameAwardsFor(
  store: Store,
  podId: string,
  gameIds: readonly string[],
): Promise<Map<string, GameAward[]>> {
  const rows = await store.awardsForGames(podId, [...gameIds]);
  const byGame = new Map<string, GameAward[]>();

  for (const award of rows) {
    if (!award.gameId) continue;
    const list = byGame.get(award.gameId) ?? [];
    list.push({
      trophyId: award.trophyId,
      owner: award.owner,
      playerId: award.playerId,
      tier: award.tier,
    });
    byGame.set(award.gameId, list);
  }

  for (const [gameId, list] of byGame) {
    list.sort(
      (first, second) =>
        (TROPHY_ORDER.get(first.trophyId) ?? Number.MAX_SAFE_INTEGER) -
        (TROPHY_ORDER.get(second.trophyId) ?? Number.MAX_SAFE_INTEGER),
    );
    byGame.set(gameId, list);
  }

  return byGame;
}

/** The public leaderboard: pods with at least five games, ranked by points. */
export async function computeLeaderboard(
  store: Store,
  scope: "all" | "season",
  now: Date,
): Promise<LeaderboardResponse> {
  const season = currentSeason(now);
  const seasonStart = new Date(`${season.startsOn}T00:00:00`);
  const seasonEnd = seasonEndsAt(season);

  type Unranked = Omit<LeaderboardEntry, "rank">;
  const rows: Unranked[] = [];

  for (const podInput of await store.listPods()) {
    const pod = await ensureTrophiesStarted(store, podInput, now);
    const games = await store.listGames(pod.id);
    if (games.length < LIMITS.rankedPodGames) continue;

    const roster = await store.listPlayers(pod.id);
    const rulePlayers = ruleRoster(roster);
    const ruleGameList = await ruleGames(store, games);
    const disabled = new Set(pod.disabledTrophies);
    const awards = await store.listAwards(pod.id);
    const counted =
      scope === "season"
        ? awards.filter((award) => award.earnedAt >= seasonStart && award.earnedAt < seasonEnd)
        : awards;

    let podPoints = 0;
    let playerPoints = 0;
    for (const award of counted) {
      if (disabled.has(award.trophyId)) continue;
      const supported = supportedTier(award.trophyId, award.playerId, rulePlayers, ruleGameList);
      const effectiveTier = Math.min(award.tier, supported);
      if (effectiveTier < 0) continue;

      const points = trophyPoints(award.trophyId, effectiveTier);
      if (award.owner === "pod") podPoints += points;
      else playerPoints += points;
    }

    rows.push({
      pod: await buildPodSummary(store, pod, now),
      // The board ranks by the pod's own points; players' points are informational.
      points: podPoints,
      playerPoints,
      games: games.length,
      players: roster.length,
      trophies: counted.length,
    });
  }

  rows.sort((first, second) => second.points - first.points || first.pod.name.localeCompare(second.pod.name));

  let rank = 0;
  let previousPoints: number | null = null;
  const pods: LeaderboardEntry[] = rows.map((row, index) => {
    if (row.points !== previousPoints) {
      rank = index + 1;
      previousPoints = row.points;
    }
    return { rank, ...row };
  });

  return {
    scope,
    seasonId: scope === "season" ? season.id : null,
    pods,
  };
}
