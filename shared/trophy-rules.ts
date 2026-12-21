/**
 * The trophy rules, as pure functions over a roster and a list of games.
 *
 * The API uses these to decide what to award and what a trophy is worth now;
 * the tests use them without a database. The rules in words are in
 * docs/achievements.md and the trophy definitions are in shared/trophies.ts.
 *
 * No rule sees a game of Season 0: that season keeps the games played before
 * the site's first season and earns nothing from them.
 */
import { hadTurnOneSolRing, type ManaColor } from "./api";
import { earnsTrophies, seasonForDate } from "./season";
import { BUILT_TROPHIES, trophyById, type TrophyOwner } from "./trophies";

/** The smallest part of a player the rules need. */
export type TrophyRulePlayer = {
  id: string;
};

/** The smallest part of a game seat the rules need. */
export type TrophyRuleSeat = {
  playerId: string;
  commander: { id: string; colorIdentity: readonly ManaColor[] } | null;
  /** True when this player had a turn 1 Sol Ring. False for games recorded before the mark. */
  turnOneSolRing: boolean;
};

/** The smallest part of a game the rules need. */
export type TrophyRuleGame = {
  id: string;
  playedOn: string;
  /** An ISO date-time; when the game was recorded. */
  createdAt: string;
  winnerId: string;
  table: readonly TrophyRuleSeat[];
  flavor: readonly string[];
  howWon: string | null;
  oneSidedness: number | null;
  turnCount: number | null;
};

export type TrophyOwnerRef = {
  owner: TrophyOwner;
  /** Null for a pod trophy, the player's id for a player trophy. */
  playerId: string | null;
};

/** One trophy's supported step for one owner. */
export type TrophyProgress = TrophyOwnerRef & {
  trophyId: string;
  /** The lowest step is 0; -1 when the games support nothing yet. */
  tier: number;
};

const ALL_COLORS: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

/**
 * The games a trophy can be earned from: those played in Season 1 or a later
 * season. Every rule works these out from these alone.
 */
export function trophyGames(games: readonly TrophyRuleGame[]): TrophyRuleGame[] {
  return games.filter((game) => earnsTrophies(game.playedOn));
}

/** Games in play order: day of play, then the moment they were recorded. */
export function orderedGames(games: readonly TrophyRuleGame[]): TrophyRuleGame[] {
  return [...games].sort(
    (first, second) =>
      first.playedOn.localeCompare(second.playedOn) ||
      first.createdAt.localeCompare(second.createdAt) ||
      first.id.localeCompare(second.id),
  );
}

function seasonIdOf(game: TrophyRuleGame): string {
  try {
    return seasonForDate(game.playedOn).id;
  } catch {
    return "";
  }
}

function tierAt(count: number, thresholds: readonly number[]): number {
  let tier = -1;
  thresholds.forEach((threshold, index) => {
    if (count >= threshold) tier = index;
  });
  return tier;
}

function seatOf(game: TrophyRuleGame, playerId: string): TrophyRuleSeat | undefined {
  return game.table.find((seat) => seat.playerId === playerId);
}

function playerWins(playerId: string, games: readonly TrophyRuleGame[]): TrophyRuleGame[] {
  return games.filter((game) => game.winnerId === playerId && seatOf(game, playerId) !== undefined);
}

function othersAtTable(game: TrophyRuleGame, playerId: string): string[] {
  return game.table.map((seat) => seat.playerId).filter((id) => id !== playerId);
}

/** The pod trophies' step for the games so far. */
function podTier(
  trophyId: string,
  roster: readonly TrophyRulePlayer[],
  games: readonly TrophyRuleGame[],
): number {
  switch (trophyId) {
    case "rule-0":
      return games.length >= 1 ? 0 : -1;

    case "the-99":
      return tierAt(games.length, [10, 50, 100, 500]);

    case "elder-dragon": {
      const seasons = new Set(games.map(seasonIdOf).filter((id) => id !== ""));
      return tierAt(seasons.size, [5, 10]);
    }

    case "command-zone": {
      const commanders = new Set<string>();
      for (const game of games) {
        for (const seat of game.table) {
          if (seat.commander) commanders.add(seat.commander.id);
        }
      }
      return tierAt(commanders.size, [10, 20, 40, 75]);
    }

    case "wubrg": {
      for (const game of games) {
        const seats = game.table.filter(
          (seat) => seat.commander !== null && seat.commander.colorIdentity.length > 0,
        );
        if (seats.length < 5) continue;

        const colors = new Set<ManaColor>();
        for (const seat of seats) {
          for (const color of seat.commander?.colorIdentity ?? []) colors.add(color);
        }
        if (ALL_COLORS.every((color) => colors.has(color))) return 0;
      }
      return -1;
    }

    case "anyone-can-win": {
      if (roster.length < 3) return -1;
      const winsBySeason = new Map<string, Set<string>>();
      const seasons = new Set<string>();
      for (const game of games) {
        const seasonId = seasonIdOf(game);
        if (seasonId === "") continue;
        seasons.add(seasonId);
        if (seatOf(game, game.winnerId) === undefined) continue;
        const winners = winsBySeason.get(seasonId) ?? new Set<string>();
        winners.add(game.winnerId);
        winsBySeason.set(seasonId, winners);
      }
      for (const seasonId of seasons) {
        const winners = winsBySeason.get(seasonId) ?? new Set<string>();
        if (roster.every((player) => winners.has(player.id))) return 0;
      }
      return -1;
    }

    case "arch-nemesis": {
      const shared = new Map<string, number>();
      for (const game of games) {
        const ids = [...new Set(game.table.map((seat) => seat.playerId))].sort();
        for (let left = 0; left < ids.length; left += 1) {
          for (let right = left + 1; right < ids.length; right += 1) {
            const key = `${ids[left]}|${ids[right]}`;
            shared.set(key, (shared.get(key) ?? 0) + 1);
          }
        }
      }
      const most = Math.max(0, ...shared.values());
      return tierAt(most, [10, 25, 50]);
    }

    case "hat-trick": {
      const winnersByDay = new Map<string, Set<string>>();
      const gamesByDay = new Map<string, number>();
      for (const game of games) {
        gamesByDay.set(game.playedOn, (gamesByDay.get(game.playedOn) ?? 0) + 1);
        const winners = winnersByDay.get(game.playedOn) ?? new Set<string>();
        winners.add(game.winnerId);
        winnersByDay.set(game.playedOn, winners);
      }
      let mostWinners = 0;
      for (const [day, count] of gamesByDay) {
        if (count < 3) continue;
        mostWinners = Math.max(mostWinners, winnersByDay.get(day)?.size ?? 0);
      }
      return tierAt(mostWinners, [3, 5]);
    }

    case "turn-1-sol-ring": {
      // A game counts when a player had the mark, or when an old game carries the old tag.
      const count = games.filter((game) => hadTurnOneSolRing(game)).length;
      return tierAt(count, [1, 10, 25]);
    }

    case "blowout": {
      const count = games.filter(
        (game) => game.oneSidedness === 5 || game.flavor.includes("One-sided win"),
      ).length;
      return tierAt(count, [1, 10]);
    }

    case "down-to-the-wire": {
      const count = games.filter((game) => game.oneSidedness === 1).length;
      return tierAt(count, [1, 10]);
    }

    case "saga": {
      const count = games.filter(
        (game) => game.howWon !== null && game.howWon.trim().length > 0,
      ).length;
      return tierAt(count, [1, 10, 25, 50]);
    }

    case "combo-off": {
      const count = games.filter((game) => game.turnCount !== null && game.turnCount <= 7).length;
      return tierAt(count, [1, 5]);
    }

    case "battlecruiser": {
      const count = games.filter((game) => game.turnCount !== null && game.turnCount >= 15).length;
      return tierAt(count, [1, 5]);
    }

    default:
      return -1;
  }
}

/** A player trophy's step for the games so far. */
function playerTier(
  trophyId: string,
  playerId: string,
  roster: readonly TrophyRulePlayer[],
  games: readonly TrophyRuleGame[],
): number {
  switch (trophyId) {
    case "first-win":
      return playerWins(playerId, games).length >= 1 ? 0 : -1;

    case "grinder": {
      const count = games.filter((game) => seatOf(game, playerId) !== undefined).length;
      return tierAt(count, [10, 50, 100, 250]);
    }

    case "winner":
      return tierAt(playerWins(playerId, games).length, [10, 25, 50, 100]);

    case "on-a-roll": {
      let current = 0;
      let longest = 0;
      for (const game of orderedGames(games)) {
        if (seatOf(game, playerId) === undefined) continue;
        if (game.winnerId === playerId) {
          current += 1;
          longest = Math.max(longest, current);
        } else {
          current = 0;
        }
      }
      return tierAt(longest, [3, 5, 10]);
    }

    case "boogeyman": {
      if (roster.length < 4) return -1;
      const beatenBySeason = new Map<string, Set<string>>();
      for (const game of playerWins(playerId, games)) {
        const seasonId = seasonIdOf(game);
        if (seasonId === "") continue;
        const beaten = beatenBySeason.get(seasonId) ?? new Set<string>();
        for (const other of othersAtTable(game, playerId)) beaten.add(other);
        beatenBySeason.set(seasonId, beaten);
      }
      const opponents = roster.map((player) => player.id).filter((id) => id !== playerId);
      for (const beaten of beatenBySeason.values()) {
        if (opponents.every((id) => beaten.has(id))) return 0;
      }
      return -1;
    }

    case "archenemy": {
      if (roster.length < 3) return -1;
      const seasonPlayers = new Map<string, Set<string>>();
      for (const game of games) {
        const seasonId = seasonIdOf(game);
        if (seasonId === "") continue;
        const players = seasonPlayers.get(seasonId) ?? new Set<string>();
        for (const seat of game.table) players.add(seat.playerId);
        seasonPlayers.set(seasonId, players);
      }
      for (const game of playerWins(playerId, games)) {
        const everyone = seasonPlayers.get(seasonIdOf(game));
        if (!everyone) continue;
        const seated = new Set(game.table.map((seat) => seat.playerId));
        if ([...everyone].every((id) => seated.has(id))) return 0;
      }
      return -1;
    }

    case "the-general": {
      const winsByCommander = new Map<string, number>();
      for (const game of playerWins(playerId, games)) {
        const commanderId = seatOf(game, playerId)?.commander?.id;
        if (!commanderId) continue;
        winsByCommander.set(commanderId, (winsByCommander.get(commanderId) ?? 0) + 1);
      }
      const most = Math.max(0, ...winsByCommander.values());
      return tierAt(most, [10, 25, 50]);
    }

    case "brewer": {
      const commanders = new Set<string>();
      for (const game of playerWins(playerId, games)) {
        const commanderId = seatOf(game, playerId)?.commander?.id;
        if (commanderId) commanders.add(commanderId);
      }
      return tierAt(commanders.size, [3, 5, 10, 20]);
    }

    default:
      return -1;
  }
}

/**
 * The step the games support for one trophy and owner: 0 for the lowest step,
 * -1 when nothing is supported yet.
 */
export function supportedTier(
  trophyId: string,
  playerId: string | null,
  roster: readonly TrophyRulePlayer[],
  games: readonly TrophyRuleGame[],
): number {
  const trophy = trophyById(trophyId);
  if (!trophy || !trophy.built) return -1;

  const earned = trophyGames(games);
  if (trophy.owner === "pod") {
    if (playerId !== null) return -1;
    return podTier(trophy.id, roster, earned);
  }

  if (playerId === null) return -1;
  if (!roster.some((player) => player.id === playerId)) return -1;
  return playerTier(trophy.id, playerId, roster, earned);
}

/** Every built trophy for every owner, with the step the games support. */
export function evaluateTrophies(
  roster: readonly TrophyRulePlayer[],
  games: readonly TrophyRuleGame[],
): TrophyProgress[] {
  const progress: TrophyProgress[] = [];
  for (const trophy of BUILT_TROPHIES) {
    if (trophy.owner === "pod") {
      progress.push({
        trophyId: trophy.id,
        owner: "pod",
        playerId: null,
        tier: supportedTier(trophy.id, null, roster, games),
      });
    } else {
      for (const player of roster) {
        progress.push({
          trophyId: trophy.id,
          owner: "player",
          playerId: player.id,
          tier: supportedTier(trophy.id, player.id, roster, games),
        });
      }
    }
  }
  return progress;
}

/**
 * The first game after which the step was supported, in play order, or null.
 * Replaying makes this agree with awarding a step when it is first reached.
 */
export function gameThatCompletedTier(
  trophyId: string,
  playerId: string | null,
  roster: readonly TrophyRulePlayer[],
  games: readonly TrophyRuleGame[],
  tier: number,
): string | null {
  if (tier < 0) return null;

  const ordered = orderedGames(trophyGames(games));
  for (let index = 0; index < ordered.length; index += 1) {
    const game = ordered[index];
    if (!game) continue;
    if (supportedTier(trophyId, playerId, roster, ordered.slice(0, index + 1)) >= tier) {
      return game.id;
    }
  }
  return null;
}
