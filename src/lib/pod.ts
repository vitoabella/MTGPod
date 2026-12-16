export type ManaColor = "W" | "U" | "B" | "R" | "G";

export type FlavorTag = "Turn 1 Sol Ring" | "One-sided win";

export type SeasonId = "season-11" | "season-12";

export type Player = {
  id: string;
  name: string;
  initials: string;
  commander: string;
  colors: ManaColor[];
};

export type Season = {
  id: SeasonId;
  number: number;
  range: string;
  startsOn: string;
  endsOn: string;
};

export type Game = {
  id: string;
  seasonId: SeasonId;
  date: string;
  winnerId: string;
  /** Everyone at the table, the winner included. */
  tableIds: string[];
  flavor: FlavorTag[];
  /** False while the game still carries a held NEW mark. */
  seen: boolean;
};

export type Standing = {
  rank: number;
  player: Player;
  wins: number;
  games: number;
  rate: number;
};

export type PairTally = {
  first: Player;
  second: Player;
  games: number;
};

export type TopPartner = {
  player: Player;
  partner: Player;
  games: number;
};

export type CommanderLeader = {
  player: Player;
  commander: string;
  wins: number;
} | null;

export const FLAVOR_TAGS: FlavorTag[] = ["Turn 1 Sol Ring", "One-sided win"];

export const POD_NAME = "Thursday Night Pod";

export const SEASONS: Season[] = [
  { id: "season-12", number: 12, range: "Sep–Dec 2026", startsOn: "2026-09-01", endsOn: "2026-12-31" },
  { id: "season-11", number: 11, range: "May–Aug 2026", startsOn: "2026-05-01", endsOn: "2026-08-31" },
];

export const PLAYERS: Player[] = [
  { id: "alex", name: "Alex", initials: "ALE", commander: "Edgar Markov", colors: ["W", "B", "R"] },
  { id: "sam", name: "Sam", initials: "SAM", commander: "Krenko, Mob Boss", colors: ["R"] },
  { id: "priya", name: "Priya", initials: "PRI", commander: "Atraxa, Praetors' Voice", colors: ["W", "U", "B", "G"] },
  { id: "jordan", name: "Jordan", initials: "JOR", commander: "Talrand, Sky Summoner", colors: ["U"] },
  { id: "maya", name: "Maya", initials: "MAY", commander: "Meren of Clan Nel Toth", colors: ["B", "G"] },
  { id: "theo", name: "Theo", initials: "THE", commander: "Rhys the Redeemed", colors: ["G", "W"] },
];

type GameInput = {
  date: string;
  winner: string;
  others: string[];
  flavor?: FlavorTag[];
  seen?: boolean;
};

function buildGames(seasonId: SeasonId, prefix: string, inputs: GameInput[]): Game[] {
  return inputs.map((input, index) => ({
    id: `${prefix}-${String(index + 1).padStart(2, "0")}`,
    seasonId,
    date: input.date,
    winnerId: input.winner,
    tableIds: [input.winner, ...input.others],
    flavor: input.flavor ?? [],
    seen: input.seen ?? true,
  }));
}

export const SAMPLE_GAMES: Game[] = [
  ...buildGames("season-12", "s12", [
    { date: "2026-09-03", winner: "priya", others: ["alex", "sam", "maya"] },
    { date: "2026-09-10", winner: "alex", others: ["jordan", "theo", "sam"], flavor: ["One-sided win"] },
    { date: "2026-09-17", winner: "sam", others: ["maya", "priya", "theo"], flavor: ["Turn 1 Sol Ring"] },
    { date: "2026-09-24", winner: "priya", others: ["jordan", "alex", "maya"] },
    { date: "2026-10-01", winner: "maya", others: ["theo", "sam", "alex"] },
    { date: "2026-10-08", winner: "alex", others: ["sam", "priya", "jordan"] },
    { date: "2026-10-15", winner: "priya", others: ["theo", "maya", "alex"], flavor: ["Turn 1 Sol Ring"] },
    { date: "2026-10-22", winner: "jordan", others: ["priya", "sam", "theo"] },
    { date: "2026-10-29", winner: "sam", others: ["alex", "maya", "jordan"], flavor: ["One-sided win"] },
    { date: "2026-11-05", winner: "priya", others: ["sam", "jordan", "theo"] },
    { date: "2026-11-12", winner: "maya", others: ["alex", "theo", "sam"] },
    { date: "2026-11-19", winner: "alex", others: ["priya", "maya", "jordan"] },
    { date: "2026-11-26", winner: "theo", others: ["sam", "priya", "alex"] },
    { date: "2026-12-03", winner: "sam", others: ["theo", "maya", "priya"], flavor: ["Turn 1 Sol Ring"] },
    { date: "2026-12-07", winner: "maya", others: ["priya", "jordan", "alex"] },
    { date: "2026-12-09", winner: "sam", others: ["alex", "jordan", "maya"] },
    { date: "2026-12-11", winner: "alex", others: ["jordan", "theo", "sam"], flavor: ["One-sided win"] },
    { date: "2026-12-14", winner: "priya", others: ["alex", "sam", "maya"], seen: false },
  ]),
  ...buildGames("season-11", "s11", [
    { date: "2026-05-07", winner: "alex", others: ["sam", "jordan", "maya"] },
    { date: "2026-05-21", winner: "priya", others: ["alex", "theo", "sam"] },
    { date: "2026-06-04", winner: "maya", others: ["priya", "jordan", "theo"] },
    { date: "2026-06-18", winner: "sam", others: ["alex", "maya", "jordan"], flavor: ["Turn 1 Sol Ring"] },
    { date: "2026-07-02", winner: "priya", others: ["sam", "theo", "maya"] },
    { date: "2026-07-16", winner: "alex", others: ["jordan", "sam", "theo"] },
    { date: "2026-07-30", winner: "jordan", others: ["maya", "priya", "alex"] },
    { date: "2026-08-13", winner: "priya", others: ["jordan", "theo", "sam"], flavor: ["One-sided win"] },
    { date: "2026-08-27", winner: "theo", others: ["alex", "maya", "priya"] },
  ]),
];

export function gamesInSeason(games: readonly Game[], seasonId: SeasonId): Game[] {
  return games.filter((game) => game.seasonId === seasonId).sort((a, b) => b.date.localeCompare(a.date));
}

export function computeStandings(players: readonly Player[], games: readonly Game[]): Standing[] {
  const rows = players.map((player) => {
    const played = games.filter((game) => game.tableIds.includes(player.id));
    const wins = played.filter((game) => game.winnerId === player.id).length;
    return {
      player,
      wins,
      games: played.length,
      rate: played.length === 0 ? 0 : wins / played.length,
    };
  });

  rows.sort((a, b) => b.wins - a.wins || b.rate - a.rate || a.player.name.localeCompare(b.player.name));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function topCommander(players: readonly Player[], games: readonly Game[]): CommanderLeader {
  const tally = new Map<string, { player: Player; wins: number }>();

  for (const game of games) {
    const player = players.find((candidate) => candidate.id === game.winnerId);
    if (!player) continue;
    const current = tally.get(player.commander);
    tally.set(player.commander, { player, wins: (current?.wins ?? 0) + 1 });
  }

  let best: CommanderLeader = null;
  for (const [commander, entry] of tally) {
    if (!best || entry.wins > best.wins || (entry.wins === best.wins && commander.localeCompare(best.commander) < 0)) {
      best = { player: entry.player, commander, wins: entry.wins };
    }
  }
  return best;
}

const pairKey = (firstId: string, secondId: string) => [firstId, secondId].sort().join("|");

export function computePairTally(players: readonly Player[], games: readonly Game[]): PairTally[] {
  const counts = new Map<string, number>();

  for (const game of games) {
    const ids = [...new Set(game.tableIds)].sort();
    for (let left = 0; left < ids.length; left += 1) {
      for (let right = left + 1; right < ids.length; right += 1) {
        const first = ids[left];
        const second = ids[right];
        if (!first || !second) continue;
        const key = pairKey(first, second);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }

  const tally: PairTally[] = [];
  for (const [key, gamesPlayed] of counts) {
    const [firstId, secondId] = key.split("|");
    const first = players.find((player) => player.id === firstId);
    const second = players.find((player) => player.id === secondId);
    if (!first || !second) continue;
    tally.push({ first, second, games: gamesPlayed });
  }

  tally.sort((a, b) => b.games - a.games || a.first.name.localeCompare(b.first.name) || a.second.name.localeCompare(b.second.name));
  return tally;
}

/** Each player's most frequent tablemate, biggest pairing first. Ties go to the alphabetical partner. */
export function topPartners(players: readonly Player[], games: readonly Game[]): TopPartner[] {
  const best = new Map<string, { partner: Player; games: number }>();

  for (const pair of computePairTally(players, games)) {
    if (!best.has(pair.first.id)) best.set(pair.first.id, { partner: pair.second, games: pair.games });
    if (!best.has(pair.second.id)) best.set(pair.second.id, { partner: pair.first, games: pair.games });
  }

  return [...best.entries()]
    .flatMap(([playerId, entry]) => {
      const player = players.find((candidate) => candidate.id === playerId);
      return player ? [{ player, ...entry }] : [];
    })
    .sort((a, b) => b.games - a.games || a.player.name.localeCompare(b.player.name));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function formatGameDate(iso: string): string {
  const [, month, day] = iso.split("-").map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? "Jan";
  return `${name} ${day ?? 1}`;
}

export function seasonLabel(season: Season): string {
  return `Season ${season.number} · ${season.range}`;
}

export function playerById(players: readonly Player[], id: string): Player | undefined {
  return players.find((player) => player.id === id);
}
