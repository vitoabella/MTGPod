/**
 * The pod's statistics. The API computes them (so a private pod can publish
 * its stats without publishing its games), and the web app shows them.
 */
import type { CommanderCard, GameRecord, PlayerSummary } from "./api";
import { seasonForDate } from "./season";

export type Standing = {
  rank: number;
  player: PlayerSummary;
  wins: number;
  games: number;
  /** Wins divided by games. 0 for a player with no games. */
  rate: number;
};

export type CommanderLeader = {
  commander: CommanderCard;
  wins: number;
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
  /** Commanders ranked by wins, most first. */
  commanders: CommanderLeader[];
  /** Pairs of players ranked by games at the same table, most first. */
  pairs: PairTally[];
};

const byName = (first: { name: string }, second: { name: string }) => first.name.localeCompare(second.name);

/** Players ranked by wins, then win rate, then name. Players without games are listed last. */
export function computeStandings(players: readonly PlayerSummary[], games: readonly GameRecord[]): Standing[] {
  const rows = players.map((player) => {
    const played = games.filter((game) => game.table.some((seat) => seat.playerId === player.id));
    const wins = played.filter((game) => game.winnerId === player.id).length;
    return { player, wins, games: played.length, rate: played.length === 0 ? 0 : wins / played.length };
  });

  rows.sort((a, b) => b.wins - a.wins || b.rate - a.rate || byName(a.player, b.player));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

/** Commanders ranked by the games won with them, most first. Ties go to alphabetical order. */
export function computeCommanderLeaders(games: readonly GameRecord[]): CommanderLeader[] {
  const tally = new Map<string, CommanderLeader>();

  for (const game of games) {
    const winner = game.table.find((seat) => seat.playerId === game.winnerId);
    if (!winner?.commander) continue;
    const current = tally.get(winner.commander.id);
    if (current) {
      current.wins += 1;
      if (!current.playerIds.includes(game.winnerId)) current.playerIds.push(game.winnerId);
    } else {
      tally.set(winner.commander.id, { commander: winner.commander, wins: 1, playerIds: [game.winnerId] });
    }
  }

  return [...tally.values()].sort(
    (a, b) => b.wins - a.wins || byName(a.commander, b.commander) || a.commander.id.localeCompare(b.commander.id),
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
  /** The commanders the player used: most wins, then most games, then name. */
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
        commanders.set(seat.commander.id, { commander: seat.commander, games: 1, wins: won ? 1 : 0 });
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
    commanders: [...commanders.values()].sort(
      (a, b) => b.wins - a.wins || b.games - a.games || byName(a.commander, b.commander),
    ),
    partners: partners.sort((a, b) => b.games - a.games || byName(a.partner, b.partner)),
  };
}
