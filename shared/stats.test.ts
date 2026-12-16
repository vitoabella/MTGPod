import { describe, expect, it } from "vitest";

import type { CommanderCard, GameRecord, PlayerSummary } from "./api";
import { computeCommanderLeaders, computePairTally, computeStandings, topPartners } from "./stats";

const card = (id: string, name: string): CommanderCard => ({
  id,
  name,
  colorIdentity: [],
  manaCost: null,
  typeLine: null,
  imageUrl: null,
  artist: null,
});

const KRENKO = card("krenko", "Krenko, Mob Boss");
const ATRAXA = card("atraxa", "Atraxa, Praetors' Voice");
const EDGAR = card("edgar", "Edgar Markov");

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: EDGAR };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: KRENKO };
const priya: PlayerSummary = { id: "priya", name: "Priya", commander: ATRAXA };
const maya: PlayerSummary = { id: "maya", name: "Maya", commander: null };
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
  };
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
