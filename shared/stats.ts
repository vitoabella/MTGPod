/**
 * The pod's statistics. The API computes them (so a private pod can publish
 * its stats without publishing its games), and the web app shows them.
 */
import type { CommanderCard, GameRecord, PlayerSummary } from "./api";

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
