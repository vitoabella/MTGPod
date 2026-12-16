import { describe, expect, it } from "vitest";

import type { CommanderCard, GameRecord, PlayerSummary } from "./api";
import { computeCommanderLeaders, computePairTally, computePlayerOverview, computeStandings, topPartners } from "./stats";

const card = (id: string, name: string): CommanderCard => ({
  id,
  name,
  colorIdentity: [],
  manaCost: null,
  typeLine: null,
  imageUrl: null,
  artist: null,
  setCode: null,
  setName: null,
});

const KRENKO = card("krenko", "Krenko, Mob Boss");
const ATRAXA = card("atraxa", "Atraxa, Praetors' Voice");
const EDGAR = card("edgar", "Edgar Markov");

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: EDGAR, claimed: false, tagline: null, accent: null, pinnedCommander: null };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: KRENKO, claimed: true, tagline: null, accent: null, pinnedCommander: null };
const priya: PlayerSummary = { id: "priya", name: "Priya", commander: ATRAXA, claimed: false, tagline: null, accent: null, pinnedCommander: null };
const maya: PlayerSummary = { id: "maya", name: "Maya", commander: null, claimed: false, tagline: null, accent: null, pinnedCommander: null };
const players = [alex, sam, priya, maya];

function game(id: string, winnerId: string, tableIds: string[], commanders: Record<string, CommanderCard> = {}): GameRecord {
  return {
    id,
    playedOn: "2026-12-01",
    createdAt: "2026-12-02T00:00:00.000Z",
    winnerId,
    table: tableIds.map((playerId) => ({ playerId, commander: commanders[playerId] ?? null })),
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 12,
    awards: [],
  };
}

function datedGame(id: string, playedOn: string, winnerId: string, tableIds: string[], commanders: Record<string, CommanderCard> = {}): GameRecord {
  return { ...game(id, winnerId, tableIds, commanders), playedOn };
}

describe("computeStandings", () => {
  it("counts wins, games and the win rate for each player", () => {
    const games = [game("g1", "alex", ["alex", "sam", "priya"]), game("g2", "sam", ["sam", "alex", "maya"])];
    const standings = computeStandings(players, games);

    expect(standings.find((row) => row.player.id === "alex")).toMatchObject({ wins: 1, games: 2, rate: 0.5 });
    expect(standings.find((row) => row.player.id === "sam")).toMatchObject({ wins: 1, games: 2, rate: 0.5 });
    expect(standings.find((row) => row.player.id === "priya")).toMatchObject({ wins: 0, games: 1, rate: 0 });
  });

  it("ranks by wins, then win rate, then name, and numbers every row", () => {
    const games = [
      game("g1", "sam", ["sam", "alex"]),
      game("g2", "sam", ["sam", "priya"]),
      game("g3", "alex", ["alex", "priya"]),
      game("g4", "priya", ["priya", "maya"]),
    ];
    const standings = computeStandings(players, games);

    expect(standings.map((row) => [row.rank, row.player.name])).toEqual([
      [1, "Sam"],
      [2, "Alex"],
      [3, "Priya"],
      [4, "Maya"],
    ]);
  });

  it("breaks a tie on wins and rate by name", () => {
    const standings = computeStandings(players, []);
    expect(standings.map((row) => row.player.name)).toEqual(["Alex", "Maya", "Priya", "Sam"]);
    expect(standings.every((row) => row.wins === 0 && row.games === 0 && row.rate === 0)).toBe(true);
  });
});

describe("computeCommanderLeaders", () => {
  it("counts wins by the commander used in the winning game", () => {
    const games = [
      game("g1", "sam", ["sam", "alex"], { sam: KRENKO, alex: EDGAR }),
      game("g2", "sam", ["sam", "priya"], { sam: ATRAXA, priya: ATRAXA }),
      game("g3", "priya", ["priya", "alex"], { priya: ATRAXA }),
    ];
    const leaders = computeCommanderLeaders(games);

    expect(leaders.map((leader) => [leader.commander.name, leader.wins, leader.playerIds])).toEqual([
      ["Atraxa, Praetors' Voice", 2, ["sam", "priya"]],
      ["Krenko, Mob Boss", 1, ["sam"]],
    ]);
  });

  it("skips wins that record no commander and orders ties by name", () => {
    const games = [game("g1", "alex", ["alex", "maya"], { alex: EDGAR }), game("g2", "maya", ["maya", "alex"])];
    expect(computeCommanderLeaders(games).map((leader) => leader.commander.name)).toEqual(["Edgar Markov"]);
  });
});

describe("computePairTally", () => {
  it("counts each pair once per game and ranks the most-paired pair first", () => {
    const games = [game("g1", "alex", ["alex", "sam", "priya"]), game("g2", "sam", ["sam", "alex", "maya"])];
    const tally = computePairTally(players, games);

    expect(tally[0]).toMatchObject({ first: { name: "Alex" }, second: { name: "Sam" }, games: 2 });
    expect(tally.filter((pair) => pair.games === 1)).toHaveLength(4);
  });

  it("ignores pairs with a player who is not on the roster", () => {
    const tally = computePairTally(players, [game("g1", "alex", ["alex", "ghost"])]);
    expect(tally).toEqual([]);
  });

  it("lists each pair once, in a stable order", () => {
    const tally = computePairTally(players, [game("g1", "maya", ["priya", "alex", "sam", "maya"])]);
    expect(tally.map((pair) => `${pair.first.name}-${pair.second.name}`)).toEqual([
      "Alex-Maya",
      "Alex-Priya",
      "Alex-Sam",
      "Maya-Priya",
      "Maya-Sam",
      "Priya-Sam",
    ]);
  });
});

describe("topPartners", () => {
  it("gives each player their most frequent tablemate", () => {
    const games = [game("g1", "alex", ["alex", "sam"]), game("g2", "sam", ["sam", "alex"]), game("g3", "priya", ["priya", "maya"])];
    const partners = topPartners(computePairTally(players, games));

    expect(partners.find((entry) => entry.player.id === "alex")).toMatchObject({ partner: { name: "Sam" }, games: 2 });
    expect(partners.find((entry) => entry.player.id === "maya")).toMatchObject({ partner: { name: "Priya" }, games: 1 });
    expect(partners).toHaveLength(4);
  });
});

describe("computePlayerOverview", () => {
  const games = [
    datedGame("g1", "2026-07-04", "alex", ["alex", "sam", "priya"], { alex: EDGAR, sam: KRENKO }),
    datedGame("g2", "2026-12-01", "alex", ["alex", "sam"], { alex: EDGAR }),
    datedGame("g3", "2026-12-08", "sam", ["sam", "alex", "maya"], { alex: KRENKO, sam: KRENKO }),
    datedGame("g4", "2026-12-10", "priya", ["priya", "maya"]),
  ];

  it("counts the player's games and wins and ignores games they did not sit down for", () => {
    const overview = computePlayerOverview(alex, players, games);

    expect(overview).toMatchObject({ games: 3, wins: 2, rate: 2 / 3 });
    expect(overview.player.name).toBe("Alex");
  });

  it("groups the record by season, newest season first", () => {
    const seasons = computePlayerOverview(alex, players, games).seasons;

    expect(seasons).toEqual([
      { seasonId: "2026-09", games: 2, wins: 1 },
      { seasonId: "2026-05", games: 1, wins: 1 },
    ]);
  });

  it("ranks commanders by wins, then games, then name", () => {
    const commanders = computePlayerOverview(alex, players, games).commanders;

    expect(commanders.map((line) => [line.commander.name, line.games, line.wins])).toEqual([
      ["Edgar Markov", 2, 2],
      ["Krenko, Mob Boss", 1, 0],
    ]);
  });

  it("leaves out seats that recorded no commander", () => {
    const commanders = computePlayerOverview(alex, players, [
      datedGame("g1", "2026-12-01", "alex", ["alex", "sam"]),
    ]).commanders;

    expect(commanders).toEqual([]);
  });

  it("lists tablemates by games shared, most first, without the player themselves", () => {
    const partners = computePlayerOverview(alex, players, games).partners;

    expect(partners.map((entry) => [entry.partner.name, entry.games])).toEqual([
      ["Sam", 3],
      ["Maya", 1],
      ["Priya", 1],
    ]);
  });

  it("gives an empty record to a player with no games", () => {
    const overview = computePlayerOverview(alex, players, []);

    expect(overview).toMatchObject({ games: 0, wins: 0, rate: 0, seasons: [], commanders: [], partners: [] });
  });
});
