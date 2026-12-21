/**
 * The pod's statistics. The API computes them (so a private pod can publish
 * its stats without publishing its games), and the web app shows them.
 */
import {
  LIMITS,
  type CommanderCard,
  type GameRecord,
  type PlayerSummary,
  type PodTrophiesResponse,
  type TrophyRarity,
  type TrophyState,
} from "./api";
import { nearestBracket } from "./bracket";
import { isIsoDate, seasonEndsAt, seasonForDate, seasonStartsAt, type Season } from "./season";
import { BUILT_TROPHIES, trophyById } from "./trophies";

export type Standing = {
  rank: number;
  player: PlayerSummary;
  wins: number;
  games: number;
  /** Wins divided by games. 0 for a player with no games. */
  rate: number;
  /**
   * The lower bound of the Wilson score of the win rate, at 95%. It is the rank
   * order, and 0 for a player with no games.
   */
  score: number;
};

export type CommanderLeader = {
  commander: CommanderCard;
  wins: number;
  /** The seats the commander was played in, among the counted games. */
  games: number;
  /** Wins divided by games. */
  rate: number;
  /**
   * The lower bound of the Wilson score of the win rate, at 95%. It is the
   * rank order, exactly as it is for the players.
   */
  score: number;
  /** The players who won with this commander in the counted games. */
  playerIds: string[];
};

export type PairTally = {
  first: PlayerSummary;
  second: PlayerSummary;
  games: number;
};

export type TopPartner = {
  player: PlayerSummary;
  partner: PlayerSummary;
  games: number;
};

export type StatsResponse = {
  standings: Standing[];
  /** Commanders that have won a game, ranked by the Wilson score of their win rate, most first. */
  commanders: CommanderLeader[];
  /** Pairs of players ranked by games at the same table, most first. */
  pairs: PairTally[];
  /**
   * The bracket to offer the next game, over every season: the one on the
   * newest game that has a bracket. Null when no game has one, and for a
   * caller who may not see the pod's games.
   */
  lastBracket: number | null;
};

const byName = (first: { name: string }, second: { name: string }) => first.name.localeCompare(second.name);

/** The z of a 95% confidence interval, used by the Wilson score. */
const WILSON_Z = 1.96;

/**
 * The lower bound of the Wilson score of a win rate, at 95%. It credits a short
 * record less than a long one, so a player with a few wins cannot outrank a
 * player with a longer, steadier record. A player with no games scores 0.
 *
 * `(p + z²/2n − z√(p(1−p)/n + z²/4n²)) / (1 + z²/n)`, where p is wins over games.
 */
export function wilsonScore(wins: number, games: number): number {
  if (games <= 0) return 0;
  const rate = wins / games;
  const zSquared = WILSON_Z * WILSON_Z;
  return (
    (rate +
      zSquared / (2 * games) -
      WILSON_Z * Math.sqrt((rate * (1 - rate)) / games + zSquared / (4 * games * games))) /
    (1 + zSquared / games)
  );
}

/**
 * Players ranked by the Wilson score, then by games played, then by name. The
 * score rewards a long record, so a player with no games is listed last.
 */
export function computeStandings(players: readonly PlayerSummary[], games: readonly GameRecord[]): Standing[] {
  const rows = players.map((player) => {
    const played = games.filter((game) => game.table.some((seat) => seat.playerId === player.id));
    const wins = played.filter((game) => game.winnerId === player.id).length;
    return {
      player,
      wins,
      games: played.length,
      rate: played.length === 0 ? 0 : wins / played.length,
      score: wilsonScore(wins, played.length),
    };
  });

  rows.sort(
    (first, second) =>
      second.score - first.score || second.games - first.games || byName(first.player, second.player),
  );
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

/**
 * The commanders that have won a game, ranked by the Wilson score of their
 * win rate, most first, then by games played, then by name: the order the
 * players are ranked in. Every seat counts toward a commander's games, so a
 * single win cannot outrank a record that keeps winning. A commander that has
 * won nothing is left out.
 */
export function computeCommanderLeaders(games: readonly GameRecord[]): CommanderLeader[] {
  const tally = new Map<string, { commander: CommanderCard; games: number; wins: number; playerIds: string[] }>();

  for (const game of games) {
    for (const seat of game.table) {
      if (!seat.commander) continue;
      const row = tally.get(seat.commander.id) ?? {
        commander: seat.commander,
        games: 0,
        wins: 0,
        playerIds: [],
      };
      row.games += 1;
      if (game.winnerId === seat.playerId) {
        row.wins += 1;
        if (!row.playerIds.includes(game.winnerId)) row.playerIds.push(game.winnerId);
      }
      tally.set(seat.commander.id, row);
    }
  }

  return [...tally.values()]
    .filter((row) => row.wins > 0)
    .map((row) => ({ ...row, rate: row.wins / row.games, score: wilsonScore(row.wins, row.games) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.games - a.games ||
        byName(a.commander, b.commander) ||
        a.commander.id.localeCompare(b.commander.id),
    );
}

const pairKey = (firstId: string, secondId: string) => [firstId, secondId].sort().join("|");

/** Every pair of players who sat at the same table, ranked by games together, most first. */
export function computePairTally(players: readonly PlayerSummary[], games: readonly GameRecord[]): PairTally[] {
  const counts = new Map<string, number>();

  for (const game of games) {
    const ids = [...new Set(game.table.map((seat) => seat.playerId))].sort();
    for (let left = 0; left < ids.length; left += 1) {
      for (let right = left + 1; right < ids.length; right += 1) {
        const key = pairKey(ids[left] ?? "", ids[right] ?? "");
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }

  const tally: PairTally[] = [];
  for (const [key, gamesTogether] of counts) {
    const [firstId, secondId] = key.split("|");
    const first = players.find((player) => player.id === firstId);
    const second = players.find((player) => player.id === secondId);
    if (!first || !second) continue;
    tally.push({ first, second, games: gamesTogether });
  }

  tally.sort(
    (a, b) => b.games - a.games || byName(a.first, b.first) || byName(a.second, b.second),
  );
  return tally;
}

/** Each player's most frequent tablemate, taken from a pair tally. */
export function topPartners(tally: readonly PairTally[]): TopPartner[] {
  const best = new Map<string, TopPartner>();

  for (const pair of tally) {
    if (!best.has(pair.first.id)) best.set(pair.first.id, { player: pair.first, partner: pair.second, games: pair.games });
    if (!best.has(pair.second.id)) best.set(pair.second.id, { player: pair.second, partner: pair.first, games: pair.games });
  }

  return [...best.values()].sort((a, b) => b.games - a.games || byName(a.player, b.player));
}

export type PlayerSeasonLine = {
  seasonId: string;
  games: number;
  wins: number;
};

export type PlayerCommanderLine = {
  commander: CommanderCard;
  games: number;
  wins: number;
  /** The lower bound of the Wilson score of the win rate, at 95%. It is the rank order. */
  score: number;
};

export type PlayerPartner = {
  partner: PlayerSummary;
  games: number;
};

/** One player's record over every season, for the player's page. */
export type PlayerOverview = {
  player: PlayerSummary;
  games: number;
  wins: number;
  /** Wins divided by games. 0 for a player with no games. */
  rate: number;
  /** The seasons the player played in, newest first. */
  seasons: PlayerSeasonLine[];
  /** The commanders the player used: by Wilson score, then most games, then name. */
  commanders: PlayerCommanderLine[];
  /** The players who shared a table with this player, most games first. */
  partners: PlayerPartner[];
};

/**
 * One player's statistics over a set of games, which may span any number of
 * seasons. Games the player did not sit down for are ignored.
 */
export function computePlayerOverview(
  player: PlayerSummary,
  players: readonly PlayerSummary[],
  games: readonly GameRecord[],
): PlayerOverview {
  const seasons = new Map<string, PlayerSeasonLine>();
  const commanders = new Map<string, PlayerCommanderLine>();
  const partnerCounts = new Map<string, number>();
  let totalGames = 0;
  let totalWins = 0;

  for (const game of games) {
    const seat = game.table.find((entry) => entry.playerId === player.id);
    if (!seat) continue;
    const won = game.winnerId === player.id;
    totalGames += 1;
    if (won) totalWins += 1;

    const seasonId = seasonForDate(game.playedOn).id;
    const season = seasons.get(seasonId);
    if (season) {
      season.games += 1;
      if (won) season.wins += 1;
    } else {
      seasons.set(seasonId, { seasonId, games: 1, wins: won ? 1 : 0 });
    }

    if (seat.commander) {
      const commander = commanders.get(seat.commander.id);
      if (commander) {
        commander.games += 1;
        if (won) commander.wins += 1;
      } else {
        commanders.set(seat.commander.id, { commander: seat.commander, games: 1, wins: won ? 1 : 0, score: 0 });
      }
    }

    for (const other of game.table) {
      if (other.playerId === player.id) continue;
      partnerCounts.set(other.playerId, (partnerCounts.get(other.playerId) ?? 0) + 1);
    }
  }

  const partners: PlayerPartner[] = [];
  for (const [partnerId, gamesTogether] of partnerCounts) {
    const partner = players.find((candidate) => candidate.id === partnerId);
    if (partner) partners.push({ partner, games: gamesTogether });
  }

  return {
    player,
    games: totalGames,
    wins: totalWins,
    rate: totalGames === 0 ? 0 : totalWins / totalGames,
    seasons: [...seasons.values()].sort((a, b) => b.seasonId.localeCompare(a.seasonId)),
    commanders: [...commanders.values()]
      .map((line) => ({ ...line, score: wilsonScore(line.wins, line.games) }))
      .sort((a, b) => b.score - a.score || b.games - a.games || byName(a.commander, b.commander)),
    partners: partners.sort((a, b) => b.games - a.games || byName(a.partner, b.partner)),
  };
}

/** A player's record over any set of games: how many they played, how many they won, and the rate between them. */
export type PlayerRecord = {
  games: number;
  wins: number;
  /** Wins divided by games. 0 for a player with no games. */
  rate: number;
};

/** The record part of a player's overview. */
export function recordOf(overview: Pick<PlayerOverview, "games" | "wins" | "rate">): PlayerRecord {
  return { games: overview.games, wins: overview.wins, rate: overview.rate };
}

/**
 * Adds records together, as an account's record over every pod it has a
 * name in. The rate is won games over played games, so a pod with many games
 * weighs more than one with few.
 */
export function combineRecords(records: readonly PlayerRecord[]): PlayerRecord {
  let games = 0;
  let wins = 0;
  for (const record of records) {
    games += record.games;
    wins += record.wins;
  }
  return { games, wins, rate: games === 0 ? 0 : wins / games };
}

/* -------------------------------------------------------------------------- */
/* An account's performance over every pod                                    */
/* -------------------------------------------------------------------------- */

/** The account's record in one season, over every pod. */
export type SeasonPerformance = {
  seasonId: string;
  games: number;
  wins: number;
  /** Wins divided by games. 0 for a season with no games. */
  rate: number;
};

/**
 * How one commander served the account: how often it was played and how often
 * it won, how quickly it wins (the turn a game won with it ended on, averaged)
 * and how cleanly (the one-sidedness of those wins, averaged). The averages are
 * null when no win with it carries that figure.
 */
export type CommanderPerformance = {
  commander: CommanderCard;
  games: number;
  wins: number;
  /** Wins divided by games. */
  rate: number;
  /** The lower bound of the Wilson score of the win rate, at 95%. It is the rank order. */
  score: number;
  /** The turn the game ended on, averaged over the games won with this commander. */
  winTurn: number | null;
  /** The one-sidedness of the games won with this commander, from 1 to 5, averaged. */
  winOneSidedness: number | null;
};

/** An account's performance over every pod it has a name in: by season, by commander, and its habits. */
export type AccountPerformance = {
  /** The seasons the account played in, newest first. */
  seasons: SeasonPerformance[];
  /** The commanders the account played, by Wilson score, then most games, then name. */
  commanders: CommanderPerformance[];
  /** How many of the account's games it had a turn 1 Sol Ring in. */
  solRings: number;
  /** The most games in a row the account won, counted over every pod in play order. */
  longestWinRun: number;
  /** The turn a won game ended on, averaged over every win with a recorded turn. */
  winTurn: number | null;
  /** The one-sidedness of the account's wins, averaged over every scored win. */
  winOneSidedness: number | null;
};

const average = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * An account's performance over a set of games from any number of pods. The
 * account may hold a different roster name in each pod, so its seats are the
 * ones whose player id is in `playerIds`. Games it did not sit down for are
 * ignored.
 */
export function computeAccountPerformance(
  playerIds: ReadonlySet<string>,
  games: readonly GameRecord[],
): AccountPerformance {
  const seasons = new Map<string, SeasonPerformance>();
  const commanders = new Map<string, CommanderPerformance & { winTurns: number[]; winScores: number[] }>();
  const winTurns: number[] = [];
  const winScores: number[] = [];
  let solRings = 0;
  let running = 0;
  let longestWinRun = 0;

  for (const game of gamesInPlayOrder(games)) {
    const seat = game.table.find((entry) => playerIds.has(entry.playerId));
    if (!seat) continue;
    const won = game.winnerId === seat.playerId;

    const seasonId = seasonIdOf(game);
    if (seasonId !== null) {
      const season = seasons.get(seasonId);
      if (season) {
        season.games += 1;
        if (won) season.wins += 1;
      } else {
        seasons.set(seasonId, { seasonId, games: 1, wins: won ? 1 : 0, rate: 0 });
      }
    }

    if (seat.turnOneSolRing) solRings += 1;

    if (won) {
      running += 1;
      longestWinRun = Math.max(longestWinRun, running);
      if (game.turnCount !== null) winTurns.push(game.turnCount);
      if (game.oneSidedness !== null) winScores.push(game.oneSidedness);
    } else {
      running = 0;
    }

    if (seat.commander) {
      const commander = commanders.get(seat.commander.id);
      if (commander) {
        commander.games += 1;
        if (won) {
          commander.wins += 1;
          if (game.turnCount !== null) commander.winTurns.push(game.turnCount);
          if (game.oneSidedness !== null) commander.winScores.push(game.oneSidedness);
        }
      } else {
        commanders.set(seat.commander.id, {
          commander: seat.commander,
          games: 1,
          wins: won ? 1 : 0,
          rate: 0,
          score: 0,
          winTurn: null,
          winOneSidedness: null,
          winTurns: won && game.turnCount !== null ? [game.turnCount] : [],
          winScores: won && game.oneSidedness !== null ? [game.oneSidedness] : [],
        });
      }
    }
  }

  return {
    seasons: [...seasons.values()]
      .map((season) => ({ ...season, rate: season.games === 0 ? 0 : season.wins / season.games }))
      .sort((first, second) => second.seasonId.localeCompare(first.seasonId)),
    commanders: [...commanders.values()]
      .map(({ winTurns: turns, winScores: scores, ...commander }) => ({
        ...commander,
        rate: commander.games === 0 ? 0 : commander.wins / commander.games,
        score: wilsonScore(commander.wins, commander.games),
        winTurn: average(turns),
        winOneSidedness: average(scores),
      }))
      .sort(
        (first, second) =>
          second.score - first.score || second.games - first.games || byName(first.commander, second.commander),
      ),
    solRings,
    longestWinRun,
    winTurn: average(winTurns),
    winOneSidedness: average(winScores),
  };
}

/** Games in play order: day of play, then the moment they were recorded. */
function gamesInPlayOrder(games: readonly GameRecord[]): GameRecord[] {
  return [...games].sort(
    (first, second) =>
      first.playedOn.localeCompare(second.playedOn) ||
      first.createdAt.localeCompare(second.createdAt) ||
      first.id.localeCompare(second.id),
  );
}

/** The season a game belongs to, or null for a date that is not a calendar day. */
function seasonIdOf(game: GameRecord): string | null {
  try {
    return seasonForDate(game.playedOn).id;
  } catch {
    return null;
  }
}

/** The weekday of a calendar day: 0 is Sunday, as `Date.getDay()` counts. */
function weekdayOf(isoDate: string): number | null {
  if (!isIsoDate(isoDate)) return null;
  const date = new Date(`${isoDate}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date.getUTCDay();
}

/* -------------------------------------------------------------------------- */
/* Runs of wins                                                               */
/* -------------------------------------------------------------------------- */

/** A run of wins in a row. */
export type WinRun = {
  playerId: string;
  /** How many games in a row this player won. */
  wins: number;
};

/**
 * Each player's longest run of wins, longest first. A run counts the games the
 * player sat down for: a game they missed does not break it, exactly as the
 * "On a Roll" trophy counts it. Runs shorter than two games are left out.
 */
export function computeWinRuns(
  players: readonly PlayerSummary[],
  games: readonly GameRecord[],
): WinRun[] {
  const running = new Map<string, number>();
  const longest = new Map<string, number>();

  for (const game of gamesInPlayOrder(games)) {
    for (const playerId of new Set(game.table.map((seat) => seat.playerId))) {
      if (game.winnerId === playerId) {
        const streak = (running.get(playerId) ?? 0) + 1;
        running.set(playerId, streak);
        if (streak > (longest.get(playerId) ?? 0)) longest.set(playerId, streak);
      } else {
        running.set(playerId, 0);
      }
    }
  }

  const names = new Map(players.map((player) => [player.id, player.name]));
  const nameOf = (playerId: string) => names.get(playerId) ?? playerId;

  return [...longest.entries()]
    .filter(([, wins]) => wins >= 2)
    .map(([playerId, wins]) => ({ playerId, wins }))
    .sort(
      (first, second) =>
        second.wins - first.wins ||
        nameOf(first.playerId).localeCompare(nameOf(second.playerId)) ||
        first.playerId.localeCompare(second.playerId),
    );
}

/* -------------------------------------------------------------------------- */
/* The pod record                                                             */
/* -------------------------------------------------------------------------- */

/** The player who won the most, with their share of every game. */
export type MostWins = {
  playerId: string;
  wins: number;
  /** Wins divided by every game the pod recorded, because each game has one winner. */
  share: number;
};

/** A player's win rate, where enough games make the rate mean something. */
export type BestWinRate = {
  playerId: string;
  games: number;
  wins: number;
  /** Wins divided by the player's games. */
  rate: number;
};

/** The rarest trophy a pod holds. */
export type RarestTrophy = {
  trophyId: string;
  /** The highest step the pod has earned for it, counting the lowest step as 0. */
  tier: number;
  /** The points it counts for now. */
  points: number;
  /**
   * How many ranked pods hold it, or null while fewer than
   * `LIMITS.rarityMinPods` pods are ranked.
   */
  podCount: number | null;
};

/**
 * The pod record: counts and fun statistics over every season. It publishes
 * counts, names and numbers only, never a date of play, so a private pod gives
 * away nothing its standings do not already give.
 */
export type PodOverview = {
  games: number;
  /** The days of play, counted once each. */
  gameNights: number;
  /** Every trophy the pod and its players hold. */
  trophies: number;
  /** The pod's points: its own trophies plus the trophies its players earned in this pod. */
  podPoints: number;
  /** The mean bracket of the games that have one, tenths included, or null when none does. */
  averageBracket: number | null;
  /** How many games have a bracket. */
  bracketGames: number;
  /** The seasons that have recorded games. */
  seasons: number;
  /** The pod's oldest season with a game, such as "2026-01"; null for a pod without games. */
  firstSeason: string | null;
  /** Null until a game has been won. */
  mostWins: MostWins | null;
  /** Null while no player has `LIMITS.topWinRateGames` games. */
  topWinRate: BestWinRate | null;
  /** Null while no run reaches `LIMITS.winRunGames` wins. */
  longestRun: WinRun | null;
  /**
   * The pod's own rarest trophies, at most `LIMITS.rarestTrophies` of them, in
   * the order the pod's name badges show them. Empty while the pod holds no
   * trophy that counts points. A player's trophies never appear here.
   */
  rarestTrophies: RarestTrophy[];
};

/** The parts of `PodTrophiesResponse` the pod record is worked out from. */
export type PodOverviewTrophies = Pick<PodTrophiesResponse, "awards" | "points" | "rarity">;

const trophyOrder = new Map(BUILT_TROPHIES.map((trophy, index) => [trophy.id, index]));

function trophyOrderOf(trophyId: string): number {
  return trophyOrder.get(trophyId) ?? Number.MAX_SAFE_INTEGER;
}

/**
 * The pod's own rarest trophies that count points: the ones the fewest ranked
 * pods hold first. While too few pods are ranked, the highest step decides
 * instead. Ties go to the higher step, then points, then display order. A
 * player's trophies never count, however rare they are.
 */
export function rarestPodTrophies(awards: readonly TrophyState[], rarity: TrophyRarity): RarestTrophy[] {
  const ranked = rarity.rankedPods >= LIMITS.rarityMinPods;

  return awards
    .filter(
      (award) =>
        award.owner === "pod" && award.points > 0 && trophyById(award.trophyId) !== undefined,
    )
    .map((award) => ({
      trophyId: award.trophyId,
      tier: award.tier,
      points: award.points,
      podCount: ranked ? (rarity.podsByTrophy[award.trophyId] ?? 0) : null,
    }))
    .sort(rarestFirst)
    .slice(0, LIMITS.rarestTrophies);
}

function rarestFirst(candidate: RarestTrophy, best: RarestTrophy): number {
  if (candidate.podCount !== null && best.podCount !== null && candidate.podCount !== best.podCount) {
    return candidate.podCount - best.podCount;
  }
  if (candidate.tier !== best.tier) return best.tier - candidate.tier;
  if (candidate.points !== best.points) return best.points - candidate.points;
  return trophyOrderOf(candidate.trophyId) - trophyOrderOf(best.trophyId);
}

/**
 * The pod record over a pod's whole history: its games, its trophies and the
 * fun statistics the owner asked for. Works from the roster, every game and
 * the pod's trophies, so it can be tested without a server or a database.
 */
export function computePodOverview(input: {
  players: readonly PlayerSummary[];
  /** Every game in every season, in any order. */
  games: readonly GameRecord[];
  /** The pod's trophies, from `PodTrophiesResponse`. */
  trophies: PodOverviewTrophies;
}): PodOverview {
  const { players, games, trophies } = input;
  const standings = computeStandings(players, games);

  const bracketed = games.filter((game) => game.bracket !== null);
  const bracketTotal = bracketed.reduce((sum, game) => sum + (game.bracket ?? 0), 0);

  const seasonIds = new Set<string>();
  for (const game of games) {
    const seasonId = seasonIdOf(game);
    if (seasonId !== null) seasonIds.add(seasonId);
  }
  const orderedSeasons = [...seasonIds].sort();

  // The most wins is chosen on wins alone: the standings rank by the Wilson
  // score, where a short strong run can sit above a longer record.
  const winsLeader = [...standings].sort(
    (first, second) =>
      second.wins - first.wins || second.score - first.score || byName(first.player, second.player),
  )[0];
  const mostWins: MostWins | null =
    winsLeader && winsLeader.wins > 0
      ? {
          playerId: winsLeader.player.id,
          wins: winsLeader.wins,
          share: games.length === 0 ? 0 : winsLeader.wins / games.length,
        }
      : null;

  const rated = standings
    .filter((row) => row.games >= LIMITS.topWinRateGames)
    .sort(
      (first, second) =>
        second.rate - first.rate ||
        second.games - first.games ||
        byName(first.player, second.player),
    );
  const bestRate = rated[0];
  const topWinRate: BestWinRate | null = bestRate
    ? { playerId: bestRate.player.id, games: bestRate.games, wins: bestRate.wins, rate: bestRate.rate }
    : null;

  const runs = computeWinRuns(players, games);
  const longest = runs[0];

  return {
    games: games.length,
    gameNights: new Set(games.map((game) => game.playedOn)).size,
    trophies: trophies.awards.length,
    podPoints: trophies.points.pod,
    averageBracket: bracketed.length === 0 ? null : bracketTotal / bracketed.length,
    bracketGames: bracketed.length,
    seasons: orderedSeasons.length,
    firstSeason: orderedSeasons[0] ?? null,
    mostWins,
    topWinRate,
    longestRun: longest && longest.wins >= LIMITS.winRunGames ? longest : null,
    rarestTrophies: rarestPodTrophies(trophies.awards, trophies.rarity),
  };
}

/**
 * The trophies a pod first earned inside one season, with the points they
 * count for now, so a season's record can be worked out the same way as the
 * whole history's. The rarity counts stay those of the board as a whole.
 */
export function trophiesEarnedIn(trophies: PodOverviewTrophies, season: Season): PodOverviewTrophies {
  const from = seasonStartsAt(season).toISOString();
  const to = seasonEndsAt(season).toISOString();
  const awards = trophies.awards.filter((award) => award.earnedAt >= from && award.earnedAt < to);

  const players: Record<string, number> = {};
  let own = 0;
  for (const award of awards) {
    if (award.owner === "player" && award.playerId) {
      players[award.playerId] = (players[award.playerId] ?? 0) + award.points;
    } else {
      own += award.points;
    }
  }
  // The pod's points are its own trophies and its players' together, as they are over every season.
  const podPoints = Object.values(players).reduce((sum, points) => sum + points, own);

  return { awards, points: { pod: podPoints, players }, rarity: trophies.rarity };
}

/* -------------------------------------------------------------------------- */
/* The statistics page                                                        */
/* -------------------------------------------------------------------------- */

/** One season's line on the statistics page. */
export type SeasonStatistics = {
  seasonId: string;
  games: number;
  /**
   * The days of play in the season, or null when the caller may not see the
   * pod's game log: a count of nights would tell an outsider when a private pod
   * plays.
   */
  gameNights: number | null;
  /** How many different players won a game. */
  winners: number;
  /** The mean turn of the games that recorded one, or null when none did. */
  averageTurn: number | null;
  /** The mean bracket of the games that have one, or null when none does. */
  averageBracket: number | null;
};

/** One commander on the statistics page. */
export type CommanderStatistics = {
  commander: CommanderCard;
  games: number;
  wins: number;
  /** Wins divided by games. */
  rate: number;
  /** The lower bound of the Wilson score of the win rate, at 95%. It is the rank order, as it is for the players. */
  score: number;
  /** The players who sat down with it, in roster order. */
  playerIds: string[];
};

/** Two players who shared a table, and how each of them did in those games. */
export type HeadToHead = {
  first: PlayerSummary;
  second: PlayerSummary;
  /** The games the two of them shared a table. */
  games: number;
  firstWins: number;
  secondWins: number;
};

/** How many games ended on one turn. */
export type TurnTally = { turns: number; games: number };

/**
 * How many games were played at one of the five whole brackets. A game recorded
 * between two, at 2.7, counts toward the one it is nearest; a dead heat counts
 * toward the stronger.
 */
export type BracketTally = { bracket: number; games: number };

/** A player and how many games they had a turn 1 Sol Ring in. */
export type TurnOneSolRingTally = { player: PlayerSummary; games: number };

/**
 * One day of play, the games it had, and the turns those games took. A night's
 * figure is the turns played at all of its tables added together: each game's
 * turns times the players at its table.
 */
export type NightTally = { playedOn: string; games: number; turns: number };

/** A weekday and how many of the pod's nights fell on it. 0 is Sunday. */
export type WeekdayTally = { weekday: number; nights: number };

/**
 * The figures that name or count the pod's days of play. They travel only to
 * whoever may see the pod's games.
 */
export type NightStatistics = {
  /** The nights with the most turns played, most first, at most `LIMITS.busiestNights` of them. */
  busiest: NightTally[];
  /** Every night of play, in date order: the strip the nights are drawn as. */
  calendar: NightTally[];
  /** How many nights fell on each weekday, Sunday first. */
  weekdays: WeekdayTally[];
  /** The weekday most of the pod's nights fell on, or null for a pod without games. */
  favoriteWeekday: WeekdayTally | null;
};

/**
 * The detailed statistics page: every season, commander, pair, turn, bracket,
 * turn 1 Sol Ring and night.
 */
export type PodStatistics = {
  /** Every season with games, newest first. */
  seasons: SeasonStatistics[];
  /** The players ranked by the Wilson score of their win rate, as the leaderboard ranks them. */
  standings: Standing[];
  /** Every commander at a table, ranked by the Wilson score of its win rate, as the players are. */
  commanders: CommanderStatistics[];
  /** Every pair of players who shared a table, most games together first. */
  headToHead: HeadToHead[];
  /** How long games run: how many ended on each turn, shortest first. */
  turns: TurnTally[];
  /**
   * The brackets the games were played at, lowest first. Every bracket is
   * listed, even one never played, and a game between two counts toward the
   * nearer one.
   */
  brackets: BracketTally[];
  /**
   * The players who had a turn 1 Sol Ring, with how many games each had one,
   * most first. A player without one is left out. Games recorded before the
   * mark was asked do not name a player, so they are not counted here.
   */
  turnOneSolRing: TurnOneSolRingTally[];
  /** Each player's longest run of wins, longest first. Runs shorter than two games are left out. */
  runs: WinRun[];
  /** Null when the caller may not see the pod's game log. */
  nights: NightStatistics | null;
};

/** How many of these nights fell on each weekday, Sunday first. A day that is not a calendar day counts nowhere. */
function weekdayCounts(nights: Iterable<string>): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const day of nights) {
    const weekday = weekdayOf(day);
    if (weekday !== null) counts[weekday] = (counts[weekday] ?? 0) + 1;
  }
  return counts;
}

/** The weekday most of these nights fell on. */
function favoriteWeekdayOf(nights: Iterable<string>): WeekdayTally | null {
  const best = weekdayCounts(nights)
    .map((nightsOnDay, weekday) => ({ weekday, nights: nightsOnDay }))
    .filter((tally) => tally.nights > 0)
    .sort((first, second) => second.nights - first.nights || first.weekday - second.weekday)[0];
  return best ?? null;
}

/**
 * The detailed statistics over a pod's whole history. Everything is public for
 * a private pod except the figures that name or count its days of play, which
 * `includeNights` leaves out.
 */
export function computePodStatistics(input: {
  players: readonly PlayerSummary[];
  /** Every game in every season, in any order. */
  games: readonly GameRecord[];
  /** False for an outsider on a private pod. */
  includeNights: boolean;
}): PodStatistics {
  const { players, games, includeNights } = input;
  const rosterOrder = new Map(players.map((player, index) => [player.id, index]));

  type SeasonRow = {
    seasonId: string;
    days: Set<string>;
    games: number;
    winners: Set<string>;
    turnTotal: number;
    turnGames: number;
    bracketTotal: number;
    bracketGames: number;
  };
  type CommanderRow = {
    commander: CommanderCard;
    games: number;
    wins: number;
    playerIds: Set<string>;
  };
  type PairRow = {
    firstId: string;
    secondId: string;
    games: number;
    firstWins: number;
    secondWins: number;
  };

  const seasonRows = new Map<string, SeasonRow>();
  const commanderRows = new Map<string, CommanderRow>();
  const pairRows = new Map<string, PairRow>();
  const turnCounts = new Map<number, number>();
  const bracketCounts = new Map<number, number>();
  const solRingCounts = new Map<string, number>();
  const nightRows = new Map<string, { games: number; turns: number }>();

  for (const game of games) {
    const seasonId = seasonIdOf(game);
    if (seasonId !== null) {
      const row = seasonRows.get(seasonId) ?? {
        seasonId,
        days: new Set<string>(),
        games: 0,
        winners: new Set<string>(),
        turnTotal: 0,
        turnGames: 0,
        bracketTotal: 0,
        bracketGames: 0,
      };
      row.games += 1;
      row.days.add(game.playedOn);
      row.winners.add(game.winnerId);
      if (game.turnCount !== null) {
        row.turnTotal += game.turnCount;
        row.turnGames += 1;
      }
      if (game.bracket !== null) {
        row.bracketTotal += game.bracket;
        row.bracketGames += 1;
      }
      seasonRows.set(seasonId, row);
    }

    const night = nightRows.get(game.playedOn) ?? { games: 0, turns: 0 };
    night.games += 1;
    // A night is measured by the turns played at all of its tables: each game's
    // turns times the players at its table. A game without a recorded turn adds none.
    if (game.turnCount !== null) {
      night.turns += game.turnCount * new Set(game.table.map((seat) => seat.playerId)).size;
    }
    nightRows.set(game.playedOn, night);
    if (game.turnCount !== null) {
      turnCounts.set(game.turnCount, (turnCounts.get(game.turnCount) ?? 0) + 1);
    }
    if (game.bracket !== null) {
      // A game between two brackets counts toward the one it is nearest.
      const bracket = nearestBracket(game.bracket);
      bracketCounts.set(bracket, (bracketCounts.get(bracket) ?? 0) + 1);
    }
    for (const seat of game.table) {
      if (seat.turnOneSolRing) {
        solRingCounts.set(seat.playerId, (solRingCounts.get(seat.playerId) ?? 0) + 1);
      }
    }

    for (const seat of game.table) {
      if (!seat.commander) continue;
      const row = commanderRows.get(seat.commander.id) ?? {
        commander: seat.commander,
        games: 0,
        wins: 0,
        playerIds: new Set<string>(),
      };
      row.games += 1;
      if (game.winnerId === seat.playerId) row.wins += 1;
      row.playerIds.add(seat.playerId);
      commanderRows.set(seat.commander.id, row);
    }

    const ids = [...new Set(game.table.map((seat) => seat.playerId))].sort();
    for (let left = 0; left < ids.length; left += 1) {
      for (let right = left + 1; right < ids.length; right += 1) {
        const firstId = ids[left] ?? "";
        const secondId = ids[right] ?? "";
        const key = `${firstId}|${secondId}`;
        const row = pairRows.get(key) ?? { firstId, secondId, games: 0, firstWins: 0, secondWins: 0 };
        row.games += 1;
        if (game.winnerId === firstId) row.firstWins += 1;
        else if (game.winnerId === secondId) row.secondWins += 1;
        pairRows.set(key, row);
      }
    }
  }

  const seasons: SeasonStatistics[] = [...seasonRows.values()]
    .sort((first, second) => second.seasonId.localeCompare(first.seasonId))
    .map((row) => ({
      seasonId: row.seasonId,
      games: row.games,
      gameNights: includeNights ? row.days.size : null,
      winners: row.winners.size,
      averageTurn: row.turnGames === 0 ? null : row.turnTotal / row.turnGames,
      averageBracket: row.bracketGames === 0 ? null : row.bracketTotal / row.bracketGames,
    }));

  const playersById = new Map(players.map((player) => [player.id, player]));

  const turnOneSolRing: TurnOneSolRingTally[] = [];
  for (const [playerId, counted] of solRingCounts) {
    const player = playersById.get(playerId);
    if (player) turnOneSolRing.push({ player, games: counted });
  }
  turnOneSolRing.sort((first, second) => second.games - first.games || byName(first.player, second.player));

  const commanders: CommanderStatistics[] = [...commanderRows.values()]
    .map((row) => ({
      commander: row.commander,
      games: row.games,
      wins: row.wins,
      rate: row.games === 0 ? 0 : row.wins / row.games,
      score: wilsonScore(row.wins, row.games),
      playerIds: [...row.playerIds].sort(
        (first, second) =>
          (rosterOrder.get(first) ?? Number.MAX_SAFE_INTEGER) -
            (rosterOrder.get(second) ?? Number.MAX_SAFE_INTEGER) ||
          first.localeCompare(second),
      ),
    }))
    .sort(
      (first, second) =>
        second.score - first.score ||
        second.games - first.games ||
        byName(first.commander, second.commander) ||
        first.commander.id.localeCompare(second.commander.id),
    );

  const headToHead: HeadToHead[] = [];
  for (const row of pairRows.values()) {
    const left = playersById.get(row.firstId);
    const right = playersById.get(row.secondId);
    if (!left || !right) continue;
    // Within a pair, the player whose name comes first is listed first, whatever their ids.
    const first = byName(left, right) <= 0 ? left : right;
    const second = first === left ? right : left;
    headToHead.push({
      first,
      second,
      games: row.games,
      firstWins: first === left ? row.firstWins : row.secondWins,
      secondWins: first === left ? row.secondWins : row.firstWins,
    });
  }
  headToHead.sort(
    (first, second) =>
      second.games - first.games ||
      byName(first.first, second.first) ||
      byName(first.second, second.second) ||
      first.first.id.localeCompare(second.first.id),
  );

  const turns: TurnTally[] = [...turnCounts.entries()]
    .sort((first, second) => first[0] - second[0])
    .map(([turns, counted]) => ({ turns, games: counted }));

  const brackets: BracketTally[] = [];
  for (let bracket = LIMITS.bracketMin; bracket <= LIMITS.bracketMax; bracket += 1) {
    brackets.push({ bracket, games: bracketCounts.get(bracket) ?? 0 });
  }

  const calendar: NightTally[] = [...nightRows.entries()]
    .sort((first, second) => first[0].localeCompare(second[0]))
    .map(([playedOn, row]) => ({ playedOn, games: row.games, turns: row.turns }));

  const nights: NightStatistics | null = includeNights
    ? {
        busiest: [...calendar]
          .sort((first, second) => second.turns - first.turns || second.playedOn.localeCompare(first.playedOn))
          .slice(0, LIMITS.busiestNights),
        calendar,
        weekdays: weekdayCounts(nightRows.keys()).map((count, weekday) => ({ weekday, nights: count })),
        favoriteWeekday: favoriteWeekdayOf(nightRows.keys()),
      }
    : null;

  return {
    seasons,
    standings: computeStandings(players, games),
    commanders,
    headToHead,
    turns,
    brackets,
    turnOneSolRing,
    runs: computeWinRuns(players, games),
    nights,
  };
}
