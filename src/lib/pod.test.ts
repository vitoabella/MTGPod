import { describe, expect, it } from "vitest";

import {
  SAMPLE_GAMES,
  SEASONS,
  computePairTally,
  computeStandings,
  formatGameDate,
  gamesInSeason,
  topCommander,
  topPartners,
  type Game,
  type Player,
} from "./pod";

const players: Player[] = [
  { id: "alex", name: "Alex", initials: "ALE", commander: "Edgar Markov", colors: ["W", "B", "R"] },
  { id: "sam", name: "Sam", initials: "SAM", commander: "Krenko, Mob Boss", colors: ["R"] },
  {
    id: "priya",
    name: "Priya",
    initials: "PRI",
    commander: "Atraxa, Praetors' Voice",
    colors: ["W", "U", "B", "G"],
  },
];

const games: Game[] = [
  {
    id: "g1",
    seasonId: "season-12",
    date: "2026-09-01",
    winnerId: "priya",
    tableIds: ["priya", "alex", "sam"],
    flavor: [],
    seen: true,
  },
  {
    id: "g2",
    seasonId: "season-12",
    date: "2026-09-08",
    winnerId: "sam",
    tableIds: ["sam", "alex"],
    flavor: [],
    seen: true,
  },
  {
    id: "g3",
    seasonId: "season-12",
    date: "2026-09-15",
    winnerId: "alex",
    tableIds: ["alex", "sam"],
    flavor: [],
    seen: true,
  },
  {
    id: "g4",
    seasonId: "season-12",
    date: "2026-09-22",
    winnerId: "priya",
    tableIds: ["priya", "sam"],
    flavor: [],
    seen: false,
  },
];

describe("computeStandings", () => {
  it("ranks by wins, then win rate, then name", () => {
    const standings = computeStandings(players, games);

    expect(standings.map((row) => row.player.id)).toEqual(["priya", "alex", "sam"]);
    expect(standings.map((row) => row.rank)).toEqual([1, 2, 3]);
  });

  it("counts a game for everyone at the table and a win only for the winner", () => {
    const standings = computeStandings(players, games);
    const priya = standings.find((row) => row.player.id === "priya");
    const sam = standings.find((row) => row.player.id === "sam");

    expect(priya).toMatchObject({ wins: 2, games: 2, rate: 1 });
    expect(sam).toMatchObject({ wins: 1, games: 4, rate: 0.25 });
  });
});

describe("topCommander", () => {
  it("returns the commander who won the most games", () => {
    expect(topCommander(players, games)).toMatchObject({
      commander: "Atraxa, Praetors' Voice",
      wins: 2,
    });
  });

  it("returns null for a season with no games", () => {
    expect(topCommander(players, [])).toBeNull();
  });
});

describe("pairings", () => {
  it("counts how often two players shared a table", () => {
    const tally = computePairTally(players, games);

    expect(tally[0]).toMatchObject({ games: 3 });
    expect([tally[0]?.first.id, tally[0]?.second.id]).toEqual(["alex", "sam"]);
  });

  it("lists each player's most frequent tablemate", () => {
    const partners = topPartners(players, games);
    const priya = partners.find((entry) => entry.player.id === "priya");

    expect(priya).toMatchObject({ games: 2, partner: { id: "sam" } });
    expect(partners.map((entry) => entry.player.id).sort()).toEqual(["alex", "priya", "sam"]);
  });
});

describe("formatGameDate", () => {
  it("writes the date as month and day", () => {
    expect(formatGameDate("2026-12-14")).toBe("Dec 14");
    expect(formatGameDate("2026-05-07")).toBe("May 7");
  });
});

describe("sample data", () => {
  it("keeps every game inside a real season and its table with its winner", () => {
    for (const game of SAMPLE_GAMES) {
      const season = SEASONS.find((candidate) => candidate.id === game.seasonId);

      expect(season, `unknown season for ${game.id}`).toBeDefined();
      expect(game.tableIds).toContain(game.winnerId);
      expect(game.date >= (season?.startsOn ?? "")).toBe(true);
      expect(game.date <= (season?.endsOn ?? "")).toBe(true);
    }
  });

  it("splits the sample games across the two seasons, newest first", () => {
    expect(SEASONS).toHaveLength(2);

    const season12 = gamesInSeason(SAMPLE_GAMES, "season-12");
    const season11 = gamesInSeason(SAMPLE_GAMES, "season-11");

    expect(season12).toHaveLength(18);
    expect(season11).toHaveLength(9);
    expect(season12[0]?.date).toBe("2026-12-14");
    expect(season12[0]?.seen).toBe(false);
  });
});
