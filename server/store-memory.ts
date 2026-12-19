import { randomUUID } from "node:crypto";

import type { CommanderCard, PlayerCard, TrophyRarity } from "../shared/api";
import { DEFAULT_POD_TIME_ZONE } from "../shared/time-zone";
import { BUILT_TROPHIES } from "../shared/trophies";
import {
  PlayerNameConflictError,
  type AwardInput,
  type GameInput,
  type Store,
  type StoredAccountCard,
  type StoredAccountSettings,
  type StoredAward,
  type StoredGame,
  type StoredMember,
  type StoredPlayer,
  type StoredPod,
} from "./store";

/**
 * An in-memory store for tests (and for the fake server used in manual checks).
 * It keeps the same promises as the Drizzle store and never touches a database.
 */
export function createMemoryStore(options: { now?: () => Date } = {}): Store {
  const clock = options.now ?? (() => new Date());
  let lastStamp = 0;

  /** Writes always get a later timestamp, so "most recent first" is stable. */
  const stamp = () => {
    lastStamp = Math.max(clock().getTime(), lastStamp + 1);
    return new Date(lastStamp);
  };

  const podRows = new Map<string, StoredPod>();
  const playerRows = new Map<string, StoredPlayer>();
  const gameRows = new Map<string, StoredGame>();
  const commanderRows = new Map<string, CommanderCard>();
  const memberRows = new Map<string, StoredMember>();
  const awardRows = new Map<string, StoredAward>();
  const accountCardRows = new Map<string, StoredAccountCard>();
  const accountSettingRows = new Map<string, StoredAccountSettings>();

  const memberKey = (podId: string, userId: string) => `${podId}:${userId}`;
  const awardKey = (podId: string, trophyId: string, ownerKey: string) =>
    `${podId}:${trophyId}:${ownerKey}`;
  const membersOf = (podId: string) =>
    [...memberRows.values()]
      .filter((member) => member.podId === podId)
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() || a.userId.localeCompare(b.userId),
      );

  const playersOf = (podId: string) =>
    [...playerRows.values()]
      .filter((player) => player.podId === podId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.name.localeCompare(b.name));

  const conflict = (podId: string, name: string, exceptId?: string) =>
    playersOf(podId).some(
      (player) => player.id !== exceptId && player.name.toLowerCase() === name.toLowerCase(),
    );

  return {
    async slugTaken(slug) {
      return [...podRows.values()].some((pod) => pod.slug === slug);
    },

    async createPod(input) {
      const pod: StoredPod = {
        id: randomUUID(),
        slug: input.slug,
        name: input.name,
        tagline: input.tagline,
        isPrivate: input.isPrivate,
        accent: "gold",
        pattern: "grid",
        bannerScene: "void",
        timeZone: DEFAULT_POD_TIME_ZONE,
        ownerKeyHash: input.ownerKeyHash,
        hiddenFromLeaderboard: false,
        trophiesStartedAt: null,
        createdAt: stamp(),
      };
      podRows.set(pod.id, pod);

      const roster = input.players.map((player) => {
        const row: StoredPlayer = {
          id: randomUUID(),
          podId: pod.id,
          name: player.name,
          tagline: null,
          accent: null,
          commanderCardId: player.commanderCardId,
          accountId: null,
          claimedAt: null,
          points: 0,
          claimTokenHash: null,
          claimTokenCreatedAt: null,
          createdAt: stamp(),
        };
        playerRows.set(row.id, row);
        return row;
      });

      return { pod, players: roster };
    },

    async findPodBySlug(slug) {
      return [...podRows.values()].find((pod) => pod.slug === slug) ?? null;
    },

    async findPodsByIds(ids) {
      const wanted = new Set(ids);
      return [...podRows.values()].filter((pod) => wanted.has(pod.id));
    },

    async listPods() {
      return [...podRows.values()].sort(
        (first, second) => second.createdAt.getTime() - first.createdAt.getTime(),
      );
    },

    async searchPods(query) {
      const wanted = query.trim().toLowerCase();
      return [...podRows.values()]
        .filter((pod) => pod.name.toLowerCase().includes(wanted) || pod.slug.toLowerCase().includes(wanted))
        .sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
        .slice(0, 50);
    },

    async setPodHidden(podId, hidden) {
      const pod = podRows.get(podId);
      if (!pod) return null;
      pod.hiddenFromLeaderboard = hidden;
      return pod;
    },

    async updatePod(podId, input) {
      const pod = podRows.get(podId);
      if (!pod) return null;
      if (input.name !== undefined) pod.name = input.name;
      if (input.tagline !== undefined) pod.tagline = input.tagline;
      if (input.isPrivate !== undefined) pod.isPrivate = input.isPrivate;
      if (input.accent !== undefined) pod.accent = input.accent;
      if (input.pattern !== undefined) pod.pattern = input.pattern;
      if (input.bannerScene !== undefined) pod.bannerScene = input.bannerScene;
      if (input.timeZone !== undefined) pod.timeZone = input.timeZone;
      return pod;
    },

    async findAccountCard(userId) {
      return accountCardRows.get(userId) ?? null;
    },

    async accountCards(userIds) {
      const cards = new Map<string, PlayerCard>();
      for (const userId of new Set(userIds)) {
        const saved = accountCardRows.get(userId);
        if (saved) cards.set(userId, saved.card);
      }
      return cards;
    },

    async setAccountCard(userId, card, updatedAt) {
      const saved: StoredAccountCard = { userId, card, updatedAt };
      accountCardRows.set(userId, saved);
      return saved;
    },

    async findAccountSettings(userId) {
      return accountSettingRows.get(userId) ?? null;
    },

    async setAccountSettings(userId, settings, updatedAt) {
      const saved: StoredAccountSettings = { userId, ...settings, updatedAt };
      accountSettingRows.set(userId, saved);
      return saved;
    },

    async markTrophiesStarted(podId, at) {
      const pod = podRows.get(podId);
      if (!pod) return null;
      if (pod.trophiesStartedAt === null) pod.trophiesStartedAt = at;
      return pod;
    },

    async findMember(podId, userId) {
      return memberRows.get(memberKey(podId, userId)) ?? null;
    },

    async listMembers(podId) {
      return membersOf(podId);
    },

    async membershipsForUser(userId) {
      return [...memberRows.values()].filter((member) => member.userId === userId);
    },

    async upsertMember(podId, userId, role) {
      const existing = memberRows.get(memberKey(podId, userId));
      if (existing) {
        existing.role = role;
        return existing;
      }
      const member: StoredMember = { podId, userId, role, createdAt: stamp() };
      memberRows.set(memberKey(podId, userId), member);
      return member;
    },

    async addMember(podId, userId, role) {
      if (memberRows.has(memberKey(podId, userId))) return null;
      const member: StoredMember = { podId, userId, role, createdAt: stamp() };
      memberRows.set(memberKey(podId, userId), member);
      return member;
    },

    async updateMemberRole(podId, userId, role) {
      const member = memberRows.get(memberKey(podId, userId));
      if (!member) return null;
      member.role = role;
      return member;
    },

    async removeMember(podId, userId) {
      return memberRows.delete(memberKey(podId, userId));
    },

    async listPlayers(podId) {
      return playersOf(podId);
    },

    async findPlayer(podId, playerId) {
      const player = playerRows.get(playerId);
      return player && player.podId === podId ? player : null;
    },

    async addPlayer(podId, input) {
      if (conflict(podId, input.name)) throw new PlayerNameConflictError();
      const player: StoredPlayer = {
        id: randomUUID(),
        podId,
        name: input.name,
        tagline: null,
        accent: null,
        commanderCardId: input.commanderCardId,
        accountId: null,
        claimedAt: null,
        points: 0,
        claimTokenHash: null,
        claimTokenCreatedAt: null,
        createdAt: stamp(),
      };
      playerRows.set(player.id, player);
      return player;
    },

    async updatePlayer(podId, playerId, input) {
      const player = playerRows.get(playerId);
      if (!player || player.podId !== podId) return null;
      if (input.name !== undefined && conflict(podId, input.name, playerId)) {
        throw new PlayerNameConflictError();
      }
      if (input.name !== undefined) player.name = input.name;
      if (input.commanderCardId !== undefined) player.commanderCardId = input.commanderCardId;
      if (input.tagline !== undefined) player.tagline = input.tagline;
      if (input.accent !== undefined) player.accent = input.accent;
      return player;
    },

    async playerHasGames(podId, playerId) {
      return [...gameRows.values()].some(
        (game) => game.podId === podId && game.table.some((seat) => seat.playerId === playerId),
      );
    },

    async deletePlayer(podId, playerId) {
      const player = playerRows.get(playerId);
      if (!player || player.podId !== podId) return false;
      playerRows.delete(playerId);
      return true;
    },

    async playerByAccount(podId, accountId) {
      return (
        [...playerRows.values()].find(
          (player) => player.podId === podId && player.accountId === accountId,
        ) ?? null
      );
    },

    async playersClaimedBy(accountId) {
      return [...playerRows.values()].filter((player) => player.accountId === accountId);
    },

    async setPlayerPoints(podId, points) {
      for (const [playerId, value] of points) {
        const player = playerRows.get(playerId);
        if (!player || player.podId !== podId) continue;
        player.points = value;
      }
    },

    async accountPoints(accountIds) {
      const wanted = new Set(accountIds);
      const totals = new Map<string, number>();
      for (const player of playerRows.values()) {
        if (player.accountId === null || !wanted.has(player.accountId)) continue;
        totals.set(player.accountId, (totals.get(player.accountId) ?? 0) + player.points);
      }
      return totals;
    },

    async accountRecords(accountIds) {
      const wanted = new Set(accountIds);
      const records = new Map<string, { games: number; wins: number }>();
      for (const game of gameRows.values()) {
        for (const seat of game.table) {
          const accountId = playerRows.get(seat.playerId)?.accountId;
          if (accountId === null || accountId === undefined || !wanted.has(accountId)) continue;
          const record = records.get(accountId) ?? { games: 0, wins: 0 };
          record.games += 1;
          if (game.winnerId === seat.playerId) record.wins += 1;
          records.set(accountId, record);
        }
      }
      return new Map(
        [...records].map(([accountId, record]) => [
          accountId,
          { games: record.games, wins: record.wins, rate: record.wins / record.games },
        ]),
      );
    },

    async accountTrophyCounts(accountIds) {
      const wanted = new Set(accountIds);
      const counts = new Map<string, number>();
      for (const award of awardRows.values()) {
        const accountId = award.playerId === null ? null : playerRows.get(award.playerId)?.accountId;
        if (accountId === null || accountId === undefined || !wanted.has(accountId)) continue;
        counts.set(accountId, (counts.get(accountId) ?? 0) + 1);
      }
      return counts;
    },

    async createClaimLink(podId, playerId, tokenHash, createdAt) {
      const player = playerRows.get(playerId);
      if (!player || player.podId !== podId) return null;
      player.claimTokenHash = tokenHash;
      player.claimTokenCreatedAt = createdAt;
      return player;
    },

    async claimPlayer(podId, playerId, accountId, claimedAt) {
      const player = playerRows.get(playerId);
      if (!player || player.podId !== podId) return null;
      player.accountId = accountId;
      player.claimedAt = claimedAt;
      player.claimTokenHash = null;
      player.claimTokenCreatedAt = null;
      if (!memberRows.has(memberKey(podId, accountId))) {
        memberRows.set(memberKey(podId, accountId), {
          podId,
          userId: accountId,
          role: "member",
          createdAt: stamp(),
        });
      }
      return player;
    },

    async unlinkPlayer(podId, playerId) {
      const player = playerRows.get(playerId);
      if (!player || player.podId !== podId) return null;
      player.accountId = null;
      player.claimedAt = null;
      player.claimTokenHash = null;
      player.claimTokenCreatedAt = null;
      return player;
    },

    async listAwards(podId) {
      return [...awardRows.values()].filter((award) => award.podId === podId);
    },

    async awardsForGames(podId, gameIds) {
      const wanted = new Set(gameIds);
      return [...awardRows.values()].filter(
        (award) =>
          award.podId === podId && award.gameId !== null && wanted.has(award.gameId),
      );
    },

    async countPodsHoldingTrophies(minGames): Promise<TrophyRarity> {
      // The same grouped count the Drizzle store makes.
      const gameCounts = new Map<string, number>();
      for (const game of gameRows.values()) {
        gameCounts.set(game.podId, (gameCounts.get(game.podId) ?? 0) + 1);
      }
      const ranked = new Set(
        [...gameCounts.entries()]
          .filter(([podId, count]) => count >= minGames && !podRows.get(podId)?.hiddenFromLeaderboard)
          .map(([podId]) => podId),
      );

      const podsByTrophy: Record<string, number> = {};
      for (const trophy of BUILT_TROPHIES) podsByTrophy[trophy.id] = 0;

      const holders = new Map<string, Set<string>>();
      for (const award of awardRows.values()) {
        if (!ranked.has(award.podId)) continue;
        if (!(award.trophyId in podsByTrophy)) continue;
        const pods = holders.get(award.trophyId) ?? new Set<string>();
        pods.add(award.podId);
        holders.set(award.trophyId, pods);
      }
      for (const [trophyId, pods] of holders) podsByTrophy[trophyId] = pods.size;

      return { rankedPods: ranked.size, podsByTrophy };
    },

    async siteCounts(since, rankedPodGames) {
      // The same figures the Drizzle store counts, over the rows kept in memory.
      const gameCounts = new Map<string, number>();
      const recentPeople = new Set<string>();
      let games = 0;
      let recentGames = 0;

      for (const game of gameRows.values()) {
        games += 1;
        gameCounts.set(game.podId, (gameCounts.get(game.podId) ?? 0) + 1);
        if (game.playedOn < since) continue;
        recentGames += 1;
        for (const seat of game.table) {
          const player = playerRows.get(seat.playerId);
          if (player) recentPeople.add(player.accountId ?? player.id);
        }
      }

      const podList = [...podRows.values()];
      const people = new Set<string>();
      for (const player of playerRows.values()) {
        people.add(player.accountId ?? player.id);
      }

      return {
        pods: {
          all: podList.length,
          // A hidden pod is not on the board, however many games it has.
          onBoard: [...gameCounts.entries()].filter(
            ([podId, count]) => count >= rankedPodGames && !podRows.get(podId)?.hiddenFromLeaderboard,
          ).length,
          private: podList.filter((pod) => pod.isPrivate).length,
          hidden: podList.filter((pod) => pod.hiddenFromLeaderboard).length,
        },
        players: playerRows.size,
        people: people.size,
        games,
        recent: { games: recentGames, people: recentPeople.size },
      };
    },

    async awardStep(input: AwardInput) {
      const key = awardKey(input.podId, input.trophyId, input.ownerKey);
      const existing = awardRows.get(key);
      if (existing) {
        if (existing.tier >= input.tier) return { award: existing, changed: false };
        existing.tier = input.tier;
        existing.gameId = input.gameId;
        existing.earnedAt = input.earnedAt;
        existing.fromArchive = input.fromArchive;
        return { award: existing, changed: true };
      }

      const award: StoredAward = {
        id: randomUUID(),
        podId: input.podId,
        trophyId: input.trophyId,
        owner: input.owner,
        playerId: input.playerId,
        ownerKey: input.ownerKey,
        tier: input.tier,
        gameId: input.gameId,
        firstEarnedAt: input.firstEarnedAt ?? input.earnedAt,
        earnedAt: input.earnedAt,
        fromArchive: input.fromArchive,
      };
      awardRows.set(key, award);
      return { award, changed: true };
    },

    async listGamesInRange(podId, from, to) {
      return [...gameRows.values()]
        .filter((game) => game.podId === podId && game.playedOn >= from && game.playedOn <= to)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((game) => ({ ...game, table: [...game.table] }));
    },

    async listGames(podId) {
      return [...gameRows.values()]
        .filter((game) => game.podId === podId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((game) => ({ ...game, table: [...game.table] }));
    },

    async findGame(podId, gameId) {
      const game = gameRows.get(gameId);
      return game && game.podId === podId ? { ...game, table: [...game.table] } : null;
    },

    async findGameByIdempotencyKey(podId, key) {
      const game = [...gameRows.values()].find(
        (row) => row.podId === podId && row.idempotencyKey === key,
      );
      return game ? { ...game, table: [...game.table] } : null;
    },

    async createGame(podId, input: GameInput, idempotencyKey: string | null) {
      // The same check the unique index makes for the Drizzle store, so a
      // simultaneous retry reuses the first game.
      if (idempotencyKey !== null) {
        const existing = [...gameRows.values()].find(
          (row) => row.podId === podId && row.idempotencyKey === idempotencyKey,
        );
        if (existing) return { game: { ...existing, table: [...existing.table] }, created: false };
      }

      const at = stamp();
      const game: StoredGame = {
        id: randomUUID(),
        podId,
        playedOn: input.playedOn,
        winnerId: input.winnerId,
        // The tag list is legacy: every new save stores it empty.
        flavor: [],
        howWon: input.howWon,
        notes: input.notes,
        oneSidedness: input.oneSidedness,
        turnCount: input.turnCount,
        bracket: input.bracket,
        idempotencyKey,
        createdAt: at,
        updatedAt: at,
        table: input.table.map((seat) => ({ ...seat })),
      };
      gameRows.set(game.id, game);
      return { game: { ...game, table: [...game.table] }, created: true };
    },

    async replaceGame(podId, gameId, input) {
      const game = gameRows.get(gameId);
      if (!game || game.podId !== podId) return null;
      game.playedOn = input.playedOn;
      game.winnerId = input.winnerId;
      // The tag list is legacy: every new save stores it empty.
      game.flavor = [];
      game.howWon = input.howWon;
      game.notes = input.notes;
      game.oneSidedness = input.oneSidedness;
      game.turnCount = input.turnCount;
      game.bracket = input.bracket;
      game.updatedAt = stamp();
      game.table = input.table.map((seat) => ({ ...seat }));
      return { ...game, table: [...game.table] };
    },

    async deleteGame(podId, gameId) {
      const game = gameRows.get(gameId);
      if (!game || game.podId !== podId) return false;
      gameRows.delete(gameId);
      return true;
    },

    async playedOnDates(podId) {
      return [...new Set([...gameRows.values()].filter((game) => game.podId === podId).map((game) => game.playedOn))];
    },

    async firstPlayedOnByPlayer(podId) {
      // The same grouped count the Drizzle store makes.
      const first = new Map<string, string>();
      for (const game of gameRows.values()) {
        if (game.podId !== podId) continue;
        for (const seat of game.table) {
          const known = first.get(seat.playerId);
          if (known === undefined || game.playedOn < known) first.set(seat.playerId, game.playedOn);
        }
      }
      return first;
    },

    async commandersByIds(ids) {
      return [...new Set(ids)]
        .map((id) => commanderRows.get(id))
        .filter((card): card is CommanderCard => card !== undefined);
    },

    async saveCommander(card) {
      commanderRows.set(card.id, card);
    },
  };
}
