import { describe, expect, it } from "vitest";

import type { CommanderCard, GameRecord, PlayerSummary, TrophyState } from "./api";
import { EMPTY_BANNER, LIMITS } from "./api";
import {
  computeCommanderLeaders,
  computePairTally,
  computePlayerOverview,
  computePodOverview,
  computePodStatistics,
  computeStandings,
  computeWinRuns,
  topPartners,
} from "./stats";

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

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: EDGAR, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: KRENKO, claimed: true, tagline: null, accent: null, banner: EMPTY_BANNER };
const priya: PlayerSummary = { id: "priya", name: "Priya", commander: ATRAXA, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
const maya: PlayerSummary = { id: "maya", name: "Maya", commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
const players = [alex, sam, priya, maya];

function game(
  id: string,
  winnerId: string,
  tableIds: string[],
  commanders: Record<string, CommanderCard> = {},
  options: Partial<
    Pick<GameRecord, "playedOn" | "createdAt" | "turnCount" | "bracket" | "flavor" | "oneSidedness">
  > = {},
): GameRecord {
  return {
    id,
    playedOn: options.playedOn ?? "2026-12-01",
    createdAt: options.createdAt ?? "2026-12-02T00:00:00.000Z",
    winnerId,
    table: tableIds.map((playerId) => ({ playerId, commander: commanders[playerId] ?? null })),
    flavor: options.flavor ?? [],
    howWon: null,
    oneSidedness: options.oneSidedness ?? null,
    notes: null,
    turnCount: options.turnCount === undefined ? 12 : options.turnCount,
    bracket: options.bracket ?? null,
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

/* -------------------------------------------------------------------------- */
/* The pod record                                                             */
/* -------------------------------------------------------------------------- */

const award = (trophyId: string, tier = 0, points = 100): TrophyState => ({
  trophyId,
  owner: "pod",
  playerId: null,
  tier,
  points,
  earnedAt: "2026-12-02T00:00:00.000Z",
  fromArchive: false,
});

const NO_TROPHIES = {
  awards: [],
  points: { pod: 0, players: {} },
  rarity: { rankedPods: 0, podsByTrophy: {} },
};

describe("computeWinRuns", () => {
  it("counts the games a player played in a row, skipping the ones they missed", () => {
    const games = [
      datedGame("g1", "2026-12-01", "alex", ["alex", "sam"]),
      datedGame("g2", "2026-12-08", "alex", ["alex", "priya"]),
      // Alex missed this one, so the run carries on.
      datedGame("g3", "2026-12-15", "sam", ["sam", "priya"]),
      datedGame("g4", "2026-12-22", "alex", ["alex", "sam"]),
      datedGame("g5", "2026-12-29", "sam", ["sam", "alex"]),
    ];

    expect(computeWinRuns(players, games)).toEqual([{ playerId: "alex", wins: 3 }]);
  });

  it("orders the longest first and leaves out single wins", () => {
    const games = [
      datedGame("g1", "2026-12-01", "sam", ["sam", "alex"]),
      datedGame("g2", "2026-12-02", "sam", ["sam", "alex"]),
      datedGame("g3", "2026-12-03", "sam", ["sam", "alex"]),
      datedGame("g4", "2026-12-04", "alex", ["alex", "sam"]),
      datedGame("g5", "2026-12-05", "alex", ["alex", "sam"]),
    ];

    expect(computeWinRuns(players, games)).toEqual([
      { playerId: "sam", wins: 3 },
      { playerId: "alex", wins: 2 },
    ]);
  });
});

describe("computePodOverview", () => {
  it("reports zeros and nulls for a pod without games", () => {
    const overview = computePodOverview({ players, games: [], trophies: NO_TROPHIES });

    expect(overview).toEqual({
      games: 0,
      gameNights: 0,
      trophies: 0,
      podPoints: 0,
      averageBracket: null,
      bracketGames: 0,
      seasons: 0,
      firstSeason: null,
      mostWins: null,
      topWinRate: null,
      longestRun: null,
      rarestTrophy: null,
    });
  });

  it("counts games, nights, seasons and the average bracket over every season", () => {
    const games = [
      game("g1", "alex", ["alex", "sam"], {}, { playedOn: "2025-02-06", bracket: 2 }),
      game("g2", "sam", ["sam", "alex"], {}, { playedOn: "2026-05-10", bracket: 4 }),
      game("g3", "alex", ["alex", "sam"], {}, { playedOn: "2026-05-10", bracket: null }),
      game("g4", "alex", ["alex", "sam"], {}, { playedOn: "2026-12-01", bracket: 5 }),
    ];

    const overview = computePodOverview({ players, games, trophies: NO_TROPHIES });

    expect(overview).toEqual({
      games: 4,
      gameNights: 3,
      trophies: 0,
      podPoints: 0,
      averageBracket: 11 / 3,
      bracketGames: 3,
      seasons: 3,
      firstSeason: "2025-01",
      mostWins: { playerId: "alex", wins: 3, share: 3 / 4 },
      topWinRate: null,
      longestRun: null,
      rarestTrophy: null,
    });
  });

  it("needs ten games for a win rate and three wins in a row for a run", () => {
    const games: GameRecord[] = [];
    for (let index = 0; index < 9; index += 1) {
      games.push(
        game(`a${index}`, "alex", ["alex", "sam"], {}, {
          playedOn: `2026-12-0${index + 1}`,
          createdAt: `2026-12-0${index + 1}T20:00:00.000Z`,
        }),
      );
    }

    expect(computePodOverview({ players, games, trophies: NO_TROPHIES }).topWinRate).toBeNull();

    games.push(
      game("a9", "sam", ["alex", "sam"], {}, {
        playedOn: "2026-12-10",
        createdAt: "2026-12-10T20:00:00.000Z",
      }),
    );
    const overview = computePodOverview({ players, games, trophies: NO_TROPHIES });

    expect(overview.topWinRate).toEqual({ playerId: "alex", games: 10, wins: 9, rate: 0.9 });
    expect(overview.longestRun).toEqual({ playerId: "alex", wins: 9 });
  });

  it("keeps a run of two wins out of the pod record", () => {
    const games = [
      game("g1", "alex", ["alex", "sam"]),
      game("g2", "alex", ["alex", "sam"], {}, { createdAt: "2026-12-03T00:00:00.000Z" }),
    ];

    expect(computePodOverview({ players, games, trophies: NO_TROPHIES }).longestRun).toBeNull();
  });

  it("picks the trophy the fewest ranked pods hold", () => {
    const trophies = {
      awards: [award("rule-0", 0, 100), award("the-99", 2, 800), award("elder-dragon", 0, 800)],
      points: { pod: 1700, players: {} },
      rarity: {
        rankedPods: LIMITS.rarityMinPods,
        podsByTrophy: { "rule-0": 14, "the-99": 9, "elder-dragon": 2 },
      },
    };

    const overview = computePodOverview({ players, games: [], trophies });

    expect(overview).toMatchObject({ trophies: 3, podPoints: 1700 });
    expect(overview.rarestTrophy).toEqual({
      trophyId: "elder-dragon",
      tier: 0,
      points: 800,
      podCount: 2,
    });
  });

  it("picks the highest step instead while too few pods are ranked", () => {
    const trophies = {
      awards: [award("rule-0", 0, 100), award("the-99", 2, 800)],
      points: { pod: 900, players: {} },
      rarity: {
        rankedPods: LIMITS.rarityMinPods - 1,
        podsByTrophy: { "rule-0": 2, "the-99": 1 },
      },
    };

    expect(computePodOverview({ players, games: [], trophies }).rarestTrophy).toEqual({
      trophyId: "the-99",
      tier: 2,
      points: 800,
      podCount: null,
    });
  });

  it("leaves a switched-off trophy out of the rarest plaque", () => {
    const trophies = {
      awards: [award("rule-0", 0, 100), award("the-99", 2, 0)],
      points: { pod: 100, players: {} },
      rarity: { rankedPods: 14, podsByTrophy: { "rule-0": 14, "the-99": 9 } },
    };

    expect(computePodOverview({ players, games: [], trophies }).rarestTrophy).toMatchObject({
      trophyId: "rule-0",
    });
  });
});

/* -------------------------------------------------------------------------- */
/* The statistics page                                                        */
/* -------------------------------------------------------------------------- */

describe("computePodStatistics", () => {
  const games = [
    game(
      "g1",
      "alex",
      ["alex", "sam", "priya"],
      { alex: EDGAR, sam: KRENKO },
      {
        playedOn: "2026-05-10",
        createdAt: "2026-05-10T20:00:00.000Z",
        turnCount: 10,
        bracket: 2,
        flavor: ["Turn 1 Sol Ring"],
      },
    ),
    game(
      "g2",
      "sam",
      ["sam", "alex"],
      { sam: KRENKO, alex: EDGAR },
      {
        playedOn: "2026-12-01",
        createdAt: "2026-12-01T20:00:00.000Z",
        turnCount: 8,
        bracket: 4,
        flavor: ["One-sided win"],
      },
    ),
    game(
      "g3",
      "alex",
      ["alex", "sam", "priya"],
      { priya: ATRAXA, alex: EDGAR },
      {
        playedOn: "2026-12-08",
        createdAt: "2026-12-08T20:00:00.000Z",
        turnCount: 12,
        bracket: null,
      },
    ),
  ];

  it("gives one line per season, newest first, with nights only when allowed", () => {
    const allowed = computePodStatistics({ players, games, includeNights: true });

    expect(allowed.seasons).toEqual([
      {
        seasonId: "2026-09",
        games: 2,
        gameNights: 2,
        winners: 2,
        averageTurn: 10,
        averageBracket: 4,
      },
      {
        seasonId: "2026-05",
        games: 1,
        gameNights: 1,
        winners: 1,
        averageTurn: 10,
        averageBracket: 2,
      },
    ]);

    const hidden = computePodStatistics({ players, games, includeNights: false });
    expect(hidden.seasons.map((line) => line.gameNights)).toEqual([null, null]);
    expect(hidden.nights).toBeNull();
  });

  it("counts a game between two brackets toward the nearer one, and averages its tenths", () => {
    const between = [
      game("b1", "alex", ["alex", "sam"], {}, { playedOn: "2026-12-01", bracket: 2.4 }),
      game("b2", "sam", ["sam", "alex"], {}, { playedOn: "2026-12-02", bracket: 2.6 }),
      game("b3", "alex", ["alex", "sam"], {}, { playedOn: "2026-12-03", bracket: 3.5 }),
      game("b4", "sam", ["sam", "alex"], {}, { playedOn: "2026-12-04", bracket: 1 }),
    ];
    const stats = computePodStatistics({ players, games: between, includeNights: true });

    // 2.4 is nearer 2, 2.6 is nearer 3, and the dead heat 3.5 counts toward 4.
    expect(stats.brackets).toEqual([
      { bracket: 1, games: 1 },
      { bracket: 2, games: 1 },
      { bracket: 3, games: 1 },
      { bracket: 4, games: 1 },
      { bracket: 5, games: 0 },
    ]);
    expect(stats.seasons[0]?.averageBracket).toBeCloseTo(2.375, 10);
  });

  it("counts commanders, pairs, turns, brackets and flavor tags", () => {
    const stats = computePodStatistics({ players, games, includeNights: true });

    expect(
      stats.commanders.map((line) => [line.commander.name, line.games, line.wins, line.rate]),
    ).toEqual([
      ["Edgar Markov", 3, 2, 2 / 3],
      ["Krenko, Mob Boss", 2, 1, 0.5],
      ["Atraxa, Praetors' Voice", 1, 0, 0],
    ]);
    expect(stats.commanders[0]?.playerIds).toEqual(["alex"]);

    expect(stats.headToHead[0]).toMatchObject({
      first: { id: "alex" },
      second: { id: "sam" },
      games: 3,
      firstWins: 2,
      secondWins: 1,
    });
    expect(stats.headToHead.map((line) => line.games)).toEqual([3, 2, 2]);

    expect(stats.turns).toEqual([
      { turns: 8, games: 1 },
      { turns: 10, games: 1 },
      { turns: 12, games: 1 },
    ]);
    expect(stats.brackets).toEqual([
      { bracket: 1, games: 0 },
      { bracket: 2, games: 1 },
      { bracket: 3, games: 0 },
      { bracket: 4, games: 1 },
      { bracket: 5, games: 0 },
    ]);
    expect(stats.flavor).toEqual([
      { flavor: "Turn 1 Sol Ring", games: 1 },
      { flavor: "One-sided win", games: 1 },
    ]);
    // Each of these wins is broken up by a loss, so there is no run to show.
    expect(stats.runs).toEqual([]);

    expect(stats.nights).toEqual({
      busiest: [
        { playedOn: "2026-12-08", games: 1 },
        { playedOn: "2026-12-01", games: 1 },
        { playedOn: "2026-05-10", games: 1 },
      ],
      favoriteWeekday: { weekday: 2, nights: 2 },
    });
  });

  it("lists the runs of wins, longest first", () => {
    const streak = [
      game("g1", "sam", ["sam", "alex"], {}, { playedOn: "2026-12-01" }),
      game("g2", "sam", ["sam", "alex"], {}, { playedOn: "2026-12-02" }),
      game("g3", "sam", ["sam", "alex"], {}, { playedOn: "2026-12-03" }),
      game("g4", "alex", ["alex", "priya"], {}, { playedOn: "2026-12-04" }),
    ];

    expect(computePodStatistics({ players, games: streak, includeNights: true }).runs).toEqual([
      { playerId: "sam", wins: 3 },
    ]);
  });

  it("gives empty tables to a pod without games", () => {    const stats = computePodStatistics({ players, games: [], includeNights: true });

    expect(stats).toEqual({
      seasons: [],
      commanders: [],
      headToHead: [],
      turns: [],
      brackets: [
        { bracket: 1, games: 0 },
        { bracket: 2, games: 0 },
        { bracket: 3, games: 0 },
        { bracket: 4, games: 0 },
        { bracket: 5, games: 0 },
      ],
      flavor: [
        { flavor: "Turn 1 Sol Ring", games: 0 },
        { flavor: "One-sided win", games: 0 },
      ],
      runs: [],
      nights: { busiest: [], favoriteWeekday: null },
    });
  });
});
