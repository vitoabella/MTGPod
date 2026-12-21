import { describe, expect, it } from "vitest";

import type { CommanderCard, GameRecord, PlayerSummary, TrophyState } from "./api";
import { LIMITS } from "./api";
import {
  combineRecords,
  computeCommanderLeaders,
  computePairTally,
  computePlayerOverview,
  computePodOverview,
  computePodStatistics,
  computeStandings,
  computeWinRuns,
  recordOf,
  topPartners,
  trophiesEarnedIn,
  wilsonScore,
} from "./stats";
import { seasonById } from "./season";

const card = (id: string, name: string): CommanderCard => ({
  id,
  name,
  colorIdentity: [],
  manaCost: null,
  typeLine: null,
  imageUrl: null,
  artUrl: null,
  scryfallUri: null,
  artist: null,
  setCode: null,
  setName: null,
});

const KRENKO = card("krenko", "Krenko, Mob Boss");
const ATRAXA = card("atraxa", "Atraxa, Praetors' Voice");
const EDGAR = card("edgar", "Edgar Markov");

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: EDGAR, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: KRENKO, decks: [], claimed: true, tagline: null, accent: null, card: null, progress: null };
const priya: PlayerSummary = { id: "priya", name: "Priya", commander: ATRAXA, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
const maya: PlayerSummary = { id: "maya", name: "Maya", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
const players = [alex, sam, priya, maya];

function game(
  id: string,
  winnerId: string,
  tableIds: string[],
  commanders: Record<string, CommanderCard> = {},
  options: Partial<
    Pick<GameRecord, "playedOn" | "createdAt" | "turnCount" | "bracket" | "oneSidedness">
  > & {
    /** The players who had a turn 1 Sol Ring. */
    solRing?: readonly string[];
  } = {},
): GameRecord {
  return {
    id,
    playedOn: options.playedOn ?? "2027-12-01",
    createdAt: options.createdAt ?? "2027-12-02T00:00:00.000Z",
    winnerId,
    table: tableIds.map((playerId) => ({
      playerId,
      commander: commanders[playerId] ?? null,
      turnOneSolRing: options.solRing?.includes(playerId) ?? false,
    })),
    flavor: [],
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

describe("wilsonScore", () => {
  it("scores a player with no games at zero", () => {
    expect(wilsonScore(0, 0)).toBe(0);
  });

  it("gives a short perfect run less credit than a longer steady one", () => {
    // 1 win from 1 game scores below 5 wins from 10.
    expect(wilsonScore(1, 1)).toBeLessThan(wilsonScore(5, 10));
  });

  it("still puts a short strong run above a long weaker one", () => {
    // 4 wins from 5 games (0.376) scores above 7 wins from 18 (0.203).
    expect(wilsonScore(4, 5)).toBeGreaterThan(wilsonScore(7, 18));
    expect(wilsonScore(4, 5)).toBeCloseTo(0.3755, 3);
  });
});

describe("computeStandings", () => {
  it("counts wins, games and the win rate for each player", () => {
    const games = [game("g1", "alex", ["alex", "sam", "priya"]), game("g2", "sam", ["sam", "alex", "maya"])];
    const standings = computeStandings(players, games);

    expect(standings.find((row) => row.player.id === "alex")).toMatchObject({ wins: 1, games: 2, rate: 0.5 });
    expect(standings.find((row) => row.player.id === "sam")).toMatchObject({ wins: 1, games: 2, rate: 0.5 });
    expect(standings.find((row) => row.player.id === "priya")).toMatchObject({ wins: 0, games: 1, rate: 0 });
  });

  it("ranks by the Wilson score and numbers every row", () => {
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
    expect(standings[0]?.score).toBeGreaterThan(standings[1]?.score ?? 0);
    expect(standings[3]?.score).toBe(0);
  });

  it("puts a short high rate above a longer, weaker record", () => {
    const games: GameRecord[] = [];
    // Sam wins 4 of 5; Alex wins 7 of 18.
    for (let index = 0; index < 4; index += 1) games.push(game(`s${index}`, "sam", ["sam", "priya"]));
    games.push(game("s4", "priya", ["sam", "priya"]));
    for (let index = 0; index < 7; index += 1) games.push(game(`a${index}`, "alex", ["alex", "maya"]));
    for (let index = 0; index < 11; index += 1) games.push(game(`m${index}`, "maya", ["alex", "maya"]));

    const standings = computeStandings(players, games);
    const rowOf = (playerId: string) => standings.find((row) => row.player.id === playerId);

    expect(rowOf("sam")).toMatchObject({ wins: 4, games: 5 });
    expect(rowOf("alex")).toMatchObject({ wins: 7, games: 18 });
    expect(rowOf("sam")?.rank).toBeLessThan(rowOf("alex")?.rank ?? 0);
  });

  it("breaks a tie on the score by games played, then by name", () => {
    // Alex and Sam have the same record, so the name decides between them.
    const equal = [game("g1", "alex", ["alex", "sam"]), game("g2", "sam", ["sam", "alex"])];
    expect(computeStandings(players, equal).map((row) => row.player.name)).toEqual([
      "Alex",
      "Sam",
      "Maya",
      "Priya",
    ]);

    // Every score is zero here, so the games played decide: Priya has one, the rest none.
    const pointless = [game("g1", "sam", ["sam", "priya"])];
    expect(computeStandings(players, pointless).map((row) => row.player.name)).toEqual([
      "Sam",
      "Priya",
      "Alex",
      "Maya",
    ]);
  });

  it("leaves players with no games last, whatever their names", () => {
    const standings = computeStandings(players, [game("g1", "sam", ["sam", "maya"])]);

    expect(standings.map((row) => row.player.name)).toEqual(["Sam", "Maya", "Alex", "Priya"]);
    expect(standings.slice(-2).every((row) => row.score === 0 && row.games === 0)).toBe(true);
  });

  it("gives every player a zero score when there are no games", () => {
    const standings = computeStandings(players, []);
    expect(standings.map((row) => row.player.name)).toEqual(["Alex", "Maya", "Priya", "Sam"]);
    expect(standings.every((row) => row.wins === 0 && row.games === 0 && row.rate === 0 && row.score === 0)).toBe(true);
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
    // Every seat counts toward the games: Atraxa sat at three tables and won two of them.
    expect(leaders[0]).toMatchObject({ games: 3, rate: 2 / 3 });
  });

  it("ranks by the Wilson score, so one win in one game follows a record that keeps winning", () => {
    const games = [
      game("g1", "sam", ["sam", "alex"], { sam: KRENKO, alex: ATRAXA }),
      ...Array.from({ length: 8 }, (_, index) =>
        game(`g${index + 2}`, "alex", ["alex", "maya"], { alex: ATRAXA, maya: EDGAR }),
      ),
    ];
    const leaders = computeCommanderLeaders(games);

    // Atraxa won eight of nine; Krenko won its only game; Edgar won nothing and is left out.
    expect(leaders.map((leader) => [leader.commander.name, leader.wins, leader.games])).toEqual([
      ["Atraxa, Praetors' Voice", 8, 9],
      ["Krenko, Mob Boss", 1, 1],
    ]);
    expect(leaders[0]?.score).toBeCloseTo(wilsonScore(8, 9), 12);
    expect(leaders[0]?.score).toBeGreaterThan(leaders[1]?.score ?? 0);
  });

  it("skips wins that record no commander and orders ties by games, then by name", () => {
    const games = [
      game("g1", "alex", ["alex", "maya"], { alex: EDGAR }),
      game("g2", "maya", ["maya", "alex"]),
      game("g3", "sam", ["sam", "alex"], { sam: KRENKO }),
      game("g4", "priya", ["priya", "alex"], { priya: ATRAXA }),
      game("g5", "alex", ["alex", "priya"], { alex: ATRAXA, priya: ATRAXA }),
    ];
    // Edgar and Krenko each won their only game and share a score, so the name orders them.
    expect(computeCommanderLeaders(games).map((leader) => leader.commander.name)).toEqual([
      "Atraxa, Praetors' Voice",
      "Edgar Markov",
      "Krenko, Mob Boss",
    ]);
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
    datedGame("g1", "2027-07-04", "alex", ["alex", "sam", "priya"], { alex: EDGAR, sam: KRENKO }),
    datedGame("g2", "2027-12-01", "alex", ["alex", "sam"], { alex: EDGAR }),
    datedGame("g3", "2027-12-08", "sam", ["sam", "alex", "maya"], { alex: KRENKO, sam: KRENKO }),
    datedGame("g4", "2027-12-10", "priya", ["priya", "maya"]),
  ];

  it("counts the player's games and wins and ignores games they did not sit down for", () => {
    const overview = computePlayerOverview(alex, players, games);

    expect(overview).toMatchObject({ games: 3, wins: 2, rate: 2 / 3 });
    expect(overview.player.name).toBe("Alex");
  });

  it("groups the record by season, newest season first", () => {
    const seasons = computePlayerOverview(alex, players, games).seasons;

    expect(seasons).toEqual([
      { seasonId: "2027-09", games: 2, wins: 1 },
      { seasonId: "2027-05", games: 1, wins: 1 },
    ]);
  });

  it("ranks commanders by the Wilson score, then games, then name", () => {
    const commanders = computePlayerOverview(alex, players, games).commanders;

    expect(commanders.map((line) => [line.commander.name, line.games, line.wins])).toEqual([
      ["Edgar Markov", 2, 2],
      ["Krenko, Mob Boss", 1, 0],
    ]);
  });

  it("leaves out seats that recorded no commander", () => {
    const commanders = computePlayerOverview(alex, players, [
      datedGame("g1", "2027-12-01", "alex", ["alex", "sam"]),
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

describe("combineRecords", () => {
  it("adds the games and wins of every pod, and works out one rate over them all", () => {
    // Averaging the two rates would give 5/6; the games decide, so it is 3 of 4.
    expect(
      combineRecords([
        { games: 3, wins: 2, rate: 2 / 3 },
        { games: 1, wins: 1, rate: 1 },
      ]),
    ).toEqual({ games: 4, wins: 3, rate: 3 / 4 });
  });

  it("skips nothing it is given, so empty records weigh nothing", () => {
    expect(
      combineRecords([
        { games: 0, wins: 0, rate: 0 },
        { games: 2, wins: 0, rate: 0 },
      ]),
    ).toEqual({ games: 2, wins: 0, rate: 0 });
  });

  it("gives an empty record when there is nothing to add", () => {
    expect(combineRecords([])).toEqual({ games: 0, wins: 0, rate: 0 });
  });

  it("takes the record part of a player's overview", () => {
    const overview = computePlayerOverview(alex, players, [datedGame("g1", "2027-12-01", "alex", ["alex", "sam"])]);
    expect(recordOf(overview)).toEqual({ games: 1, wins: 1, rate: 1 });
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
  earnedAt: "2027-12-02T00:00:00.000Z",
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
      datedGame("g1", "2027-12-01", "alex", ["alex", "sam"]),
      datedGame("g2", "2027-12-08", "alex", ["alex", "priya"]),
      // Alex missed this one, so the run carries on.
      datedGame("g3", "2027-12-15", "sam", ["sam", "priya"]),
      datedGame("g4", "2027-12-22", "alex", ["alex", "sam"]),
      datedGame("g5", "2027-12-29", "sam", ["sam", "alex"]),
    ];

    expect(computeWinRuns(players, games)).toEqual([{ playerId: "alex", wins: 3 }]);
  });

  it("orders the longest first and leaves out single wins", () => {
    const games = [
      datedGame("g1", "2027-12-01", "sam", ["sam", "alex"]),
      datedGame("g2", "2027-12-02", "sam", ["sam", "alex"]),
      datedGame("g3", "2027-12-03", "sam", ["sam", "alex"]),
      datedGame("g4", "2027-12-04", "alex", ["alex", "sam"]),
      datedGame("g5", "2027-12-05", "alex", ["alex", "sam"]),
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
      rarestTrophies: [],
    });
  });

  it("counts games, nights, seasons and the average bracket over every season", () => {
    const games = [
      game("g1", "alex", ["alex", "sam"], {}, { playedOn: "2026-02-06", bracket: 2 }),
      game("g2", "sam", ["sam", "alex"], {}, { playedOn: "2027-05-10", bracket: 4 }),
      game("g3", "alex", ["alex", "sam"], {}, { playedOn: "2027-05-10", bracket: null }),
      game("g4", "alex", ["alex", "sam"], {}, { playedOn: "2027-12-01", bracket: 5 }),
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
      firstSeason: "2026-01",
      mostWins: { playerId: "alex", wins: 3, share: 3 / 4 },
      topWinRate: null,
      longestRun: null,
      rarestTrophies: [],
    });
  });

  it("picks the most wins on wins alone, not on the rank order", () => {
    const games: GameRecord[] = [];
    const add = (winnerId: string, tableIds: string[], count: number) => {
      for (let index = 0; index < count; index += 1) {
        games.push(game(`g${games.length}`, winnerId, tableIds));
      }
    };
    // Sam wins 4 of 5, Alex wins 7 of 18, and two players sit between them.
    add("sam", ["sam", "priya"], 4);
    add("priya", ["sam", "priya"], 1);
    add("alex", ["alex", "priya"], 4);
    add("priya", ["alex", "priya"], 5);
    add("alex", ["alex", "maya"], 3);
    add("maya", ["alex", "maya"], 6);

    const standings = computeStandings(players, games);
    expect(standings.map((row) => [row.player.name, row.wins, row.games])).toEqual([
      ["Sam", 4, 5],
      ["Maya", 6, 9],
      ["Priya", 6, 14],
      ["Alex", 7, 18],
    ]);

    // Alex has the most wins but only ranks fourth, so the figure cannot come from rank one.
    expect(computePodOverview({ players, games, trophies: NO_TROPHIES }).mostWins).toEqual({
      playerId: "alex",
      wins: 7,
      share: 7 / 23,
    });
  });

  it("breaks a tie on the most wins by the better score, then the name", () => {
    const tiedOnScore = [
      // Sam wins 2 of 2, Alex wins 2 of 6, Maya wins 2 of 4.
      game("g1", "sam", ["sam", "alex"]),
      game("g2", "sam", ["sam", "alex"], {}, { createdAt: "2027-12-03T00:00:00.000Z" }),
      game("g3", "maya", ["maya", "alex"], {}, { createdAt: "2027-12-04T00:00:00.000Z" }),
      game("g4", "maya", ["maya", "alex"], {}, { createdAt: "2027-12-05T00:00:00.000Z" }),
      game("g5", "alex", ["maya", "alex"], {}, { createdAt: "2027-12-06T00:00:00.000Z" }),
      game("g6", "alex", ["maya", "alex"], {}, { createdAt: "2027-12-07T00:00:00.000Z" }),
    ];
    // All three have two wins; Sam's came from the fewest games, so Sam scores highest.
    expect(computePodOverview({ players, games: tiedOnScore, trophies: NO_TROPHIES }).mostWins).toMatchObject({
      playerId: "sam",
      wins: 2,
    });

    const tiedOnName = [game("g1", "sam", ["sam", "alex"]), game("g2", "alex", ["sam", "alex"])];
    // The same record leaves the name to decide, and Alex comes first.
    expect(computePodOverview({ players, games: tiedOnName, trophies: NO_TROPHIES }).mostWins).toMatchObject({
      playerId: "alex",
      wins: 1,
    });
  });

  it("needs ten games for a win rate and three wins in a row for a run", () => {
    const games: GameRecord[] = [];
    for (let index = 0; index < 9; index += 1) {
      games.push(
        game(`a${index}`, "alex", ["alex", "sam"], {}, {
          playedOn: `2027-12-0${index + 1}`,
          createdAt: `2027-12-0${index + 1}T20:00:00.000Z`,
        }),
      );
    }

    expect(computePodOverview({ players, games, trophies: NO_TROPHIES }).topWinRate).toBeNull();

    games.push(
      game("a9", "sam", ["alex", "sam"], {}, {
        playedOn: "2027-12-10",
        createdAt: "2027-12-10T20:00:00.000Z",
      }),
    );
    const overview = computePodOverview({ players, games, trophies: NO_TROPHIES });

    expect(overview.topWinRate).toEqual({ playerId: "alex", games: 10, wins: 9, rate: 0.9 });
    expect(overview.longestRun).toEqual({ playerId: "alex", wins: 9 });
  });

  it("keeps a run of two wins out of the pod record", () => {
    const games = [
      game("g1", "alex", ["alex", "sam"]),
      game("g2", "alex", ["alex", "sam"], {}, { createdAt: "2027-12-03T00:00:00.000Z" }),
    ];

    expect(computePodOverview({ players, games, trophies: NO_TROPHIES }).longestRun).toBeNull();
  });

  it("picks the trophies the fewest ranked pods hold, rarest first", () => {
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
    expect(overview.rarestTrophies).toEqual([
      { trophyId: "elder-dragon", tier: 0, points: 800, podCount: 2 },
      { trophyId: "the-99", tier: 2, points: 800, podCount: 9 },
      { trophyId: "rule-0", tier: 0, points: 100, podCount: 14 },
    ]);
  });

  it("shows at most three rarest trophies", () => {
    const trophies = {
      awards: [
        award("rule-0", 0, 100),
        award("the-99", 10, 900),
        award("elder-dragon", 2, 800),
        award("command-zone", 0, 300),
      ],
      points: { pod: 2100, players: {} },
      rarity: {
        rankedPods: 14,
        podsByTrophy: { "rule-0": 14, "the-99": 9, "elder-dragon": 3, "command-zone": 7 },
      },
    };

    const trophiesShown = computePodOverview({ players, games: [], trophies }).rarestTrophies;

    expect(trophiesShown).toHaveLength(LIMITS.rarestTrophies);
    expect(trophiesShown.map((entry) => entry.trophyId)).toEqual([
      "elder-dragon",
      "command-zone",
      "the-99",
    ]);
  });

  it("never shows a player's trophy among the pod's rarest", () => {
    const trophies = {
      awards: [
        award("rule-0", 0, 100),
        { ...award("first-win", 0, 5000), owner: "player" as const, playerId: "alex" },
      ],
      points: { pod: 5100, players: { alex: 5000 } },
      rarity: {
        rankedPods: 14,
        podsByTrophy: { "rule-0": 14, "first-win": 1 },
      },
    };

    expect(computePodOverview({ players, games: [], trophies }).rarestTrophies).toEqual([
      { trophyId: "rule-0", tier: 0, points: 100, podCount: 14 },
    ]);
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

    expect(computePodOverview({ players, games: [], trophies }).rarestTrophies).toEqual([
      { trophyId: "the-99", tier: 2, points: 800, podCount: null },
      { trophyId: "rule-0", tier: 0, points: 100, podCount: null },
    ]);
  });

  it("leaves a trophy that counts no points out of the rarest", () => {
    const trophies = {
      awards: [award("rule-0", 0, 100), award("the-99", 2, 0)],
      points: { pod: 100, players: {} },
      rarity: { rankedPods: 14, podsByTrophy: { "rule-0": 14, "the-99": 9 } },
    };

    expect(computePodOverview({ players, games: [], trophies }).rarestTrophies).toMatchObject([
      { trophyId: "rule-0" },
    ]);
  });
});

describe("trophiesEarnedIn", () => {
  const trophies = {
    awards: [
      award("rule-0", 0, 100),
      { ...award("first-win", 0, 100), owner: "player" as const, playerId: "sam", earnedAt: "2027-06-15T00:00:00.000Z" },
      { ...award("saga", 0, 200), earnedAt: "2027-05-01T00:00:00.000Z" },
      { ...award("grinder", 0, 300), earnedAt: "2027-09-01T00:00:00.000Z" },
    ],
    points: { pod: 700, players: { sam: 100 } },
    rarity: { rankedPods: 14, podsByTrophy: { "rule-0": 14 } },
  };

  it("keeps the trophies first earned inside the season, with the points they count for now", () => {
    const season = seasonById("2027-05");

    expect(trophiesEarnedIn(trophies, season)).toEqual({
      // The season opens on 1 May and closes before 1 September at midnight GMT+00.
      awards: [trophies.awards[1], trophies.awards[2]],
      points: { pod: 300, players: { sam: 100 } },
      rarity: trophies.rarity,
    });
  });

  it("leaves a season without a trophy empty, and never touches the whole history's figures", () => {
    const empty = trophiesEarnedIn(trophies, seasonById("2027-01"));

    expect(empty).toEqual({
      awards: [],
      points: { pod: 0, players: {} },
      rarity: trophies.rarity,
    });
    expect(trophies.points.pod).toBe(700);
    expect(trophies.awards).toHaveLength(4);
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
        playedOn: "2027-05-10",
        createdAt: "2027-05-10T20:00:00.000Z",
        turnCount: 10,
        bracket: 2,
        solRing: ["alex"],
      },
    ),
    game(
      "g2",
      "sam",
      ["sam", "alex"],
      { sam: KRENKO, alex: EDGAR },
      {
        playedOn: "2027-12-01",
        createdAt: "2027-12-01T20:00:00.000Z",
        turnCount: 8,
        bracket: 4,
        solRing: ["sam"],
      },
    ),
    game(
      "g3",
      "alex",
      ["alex", "sam", "priya"],
      { priya: ATRAXA, alex: EDGAR },
      {
        playedOn: "2027-12-08",
        createdAt: "2027-12-08T20:00:00.000Z",
        turnCount: 12,
        bracket: null,
        solRing: ["alex"],
      },
    ),
  ];

  it("gives one line per season, newest first, with nights only when allowed", () => {
    const allowed = computePodStatistics({ players, games, includeNights: true });

    expect(allowed.seasons).toEqual([
      {
        seasonId: "2027-09",
        games: 2,
        gameNights: 2,
        winners: 2,
        averageTurn: 10,
        averageBracket: 4,
      },
      {
        seasonId: "2027-05",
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
      game("b1", "alex", ["alex", "sam"], {}, { playedOn: "2027-12-01", bracket: 2.4 }),
      game("b2", "sam", ["sam", "alex"], {}, { playedOn: "2027-12-02", bracket: 2.6 }),
      game("b3", "alex", ["alex", "sam"], {}, { playedOn: "2027-12-03", bracket: 3.5 }),
      game("b4", "sam", ["sam", "alex"], {}, { playedOn: "2027-12-04", bracket: 1 }),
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

  it("counts commanders, pairs, turns, brackets and turn 1 Sol Rings", () => {
    const stats = computePodStatistics({ players, games, includeNights: true });

    expect(
      stats.commanders.map((line) => [line.commander.name, line.games, line.wins, line.rate]),
    ).toEqual([
      ["Edgar Markov", 3, 2, 2 / 3],
      ["Krenko, Mob Boss", 2, 1, 0.5],
      ["Atraxa, Praetors' Voice", 1, 0, 0],
    ]);
    expect(stats.commanders[0]?.playerIds).toEqual(["alex"]);
    // The score is the players' ranking: two wins in three games outrank one in two.
    expect(stats.commanders.map((line) => line.score)).toEqual([
      wilsonScore(2, 3),
      wilsonScore(1, 2),
      wilsonScore(0, 1),
    ]);
    expect(stats.commanders[0]?.score).toBeGreaterThan(stats.commanders[1]?.score ?? 0);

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
    expect(stats.turnOneSolRing.map((line) => [line.player.id, line.games])).toEqual([
      ["alex", 2],
      ["sam", 1],
    ]);
    // Each of these wins is broken up by a loss, so there is no run to show.
    expect(stats.runs).toEqual([]);

    expect(stats.nights).toEqual({
      busiest: [
        { playedOn: "2027-12-08", games: 1, turns: 36 },
        { playedOn: "2027-05-10", games: 1, turns: 30 },
        { playedOn: "2027-12-01", games: 1, turns: 16 },
      ],
      calendar: [
        { playedOn: "2027-05-10", games: 1, turns: 30 },
        { playedOn: "2027-12-01", games: 1, turns: 16 },
        { playedOn: "2027-12-08", games: 1, turns: 36 },
      ],
      weekdays: [
        { weekday: 0, nights: 0 },
        { weekday: 1, nights: 1 },
        { weekday: 2, nights: 0 },
        { weekday: 3, nights: 2 },
        { weekday: 4, nights: 0 },
        { weekday: 5, nights: 0 },
        { weekday: 6, nights: 0 },
      ],
      favoriteWeekday: { weekday: 3, nights: 2 },
    });
  });

  it("measures a night by the turns played at all of its tables", () => {
    const night = [
      game("n1", "alex", ["alex", "sam"], {}, { playedOn: "2027-12-04", turnCount: 8 }),
      game("n2", "sam", ["sam", "alex", "priya"], {}, { playedOn: "2027-12-04", turnCount: 8 }),
      game("n3", "alex", ["alex", "sam", "priya", "maya"], {}, { playedOn: "2027-12-04", turnCount: 8 }),
      // A game with no recorded turn counts as no turns: the night stays at 72.
      game("n4", "maya", ["maya", "priya"], {}, { playedOn: "2027-12-04", turnCount: null }),
      // A quieter night with one long game.
      game("n5", "sam", ["sam", "alex", "priya"], {}, { playedOn: "2027-12-11", turnCount: 20 }),
      // A night whose only game has no turn keeps its game count and shows no turns.
      game("n6", "priya", ["priya", "maya"], {}, { playedOn: "2027-12-18", turnCount: null }),
    ];

    const stats = computePodStatistics({ players, games: night, includeNights: true });

    // 2×8 + 3×8 + 4×8 = 72, and the game without a turn adds nothing.
    expect(stats.nights?.busiest).toEqual([
      { playedOn: "2027-12-04", games: 4, turns: 72 },
      { playedOn: "2027-12-11", games: 1, turns: 60 },
      { playedOn: "2027-12-18", games: 1, turns: 0 },
    ]);
    // The strip is drawn from every night in date order, and each weekday from its own count.
    expect(stats.nights?.calendar.map((night) => night.playedOn)).toEqual([
      "2027-12-04",
      "2027-12-11",
      "2027-12-18",
    ]);
    // Each of those days is a Saturday in 2027.
    expect(stats.nights?.weekdays.filter((tally) => tally.nights > 0)).toEqual([{ weekday: 6, nights: 3 }]);
    expect(stats.nights?.weekdays).toHaveLength(7);
    expect(stats.nights?.favoriteWeekday).toEqual({ weekday: 6, nights: 3 });
  });

  it("counts a pair's wins in games of three and four players", () => {
    const tables = [
      // Three players: Alex wins with Sam at the table.
      game("p1", "alex", ["alex", "sam", "priya"], {}, { playedOn: "2027-12-01" }),
      // Three players: a third player wins, so neither of the pair does.
      game("p2", "priya", ["alex", "sam", "priya"], {}, { playedOn: "2027-12-02" }),
      // Four players: Sam wins with Alex at the table.
      game("p3", "sam", ["alex", "sam", "priya", "maya"], {}, { playedOn: "2027-12-03" }),
      // Four players: a fourth player wins, so neither of the pair does.
      game("p4", "maya", ["alex", "sam", "priya", "maya"], {}, { playedOn: "2027-12-04" }),
    ];

    const stats = computePodStatistics({ players, games: tables, includeNights: true });
    const alexVsSam = stats.headToHead.find(
      (line) =>
        [line.first.id, line.second.id].includes("alex") && [line.first.id, line.second.id].includes("sam"),
    );

    expect(alexVsSam).toMatchObject({
      first: { id: "alex" },
      second: { id: "sam" },
      games: 4,
      firstWins: 1,
      secondWins: 1,
    });
  });

  it("does not credit an old game's tag to any player", () => {
    const legacy: GameRecord = {
      ...game("legacy", "alex", ["alex", "sam"]),
      flavor: ["Turn 1 Sol Ring"],
    };

    expect(
      computePodStatistics({ players, games: [legacy], includeNights: true }).turnOneSolRing,
    ).toEqual([]);
  });

  it("lists the runs of wins, longest first", () => {
    const streak = [
      game("g1", "sam", ["sam", "alex"], {}, { playedOn: "2027-12-01" }),
      game("g2", "sam", ["sam", "alex"], {}, { playedOn: "2027-12-02" }),
      game("g3", "sam", ["sam", "alex"], {}, { playedOn: "2027-12-03" }),
      game("g4", "alex", ["alex", "priya"], {}, { playedOn: "2027-12-04" }),
    ];

    expect(computePodStatistics({ players, games: streak, includeNights: true }).runs).toEqual([
      { playerId: "sam", wins: 3 },
    ]);
  });

  it("gives empty tables to a pod without games", () => {    const stats = computePodStatistics({ players, games: [], includeNights: true });

    expect(stats).toEqual({
      seasons: [],
      standings: [alex, maya, priya, sam].map((player, index) => ({
        rank: index + 1,
        player,
        wins: 0,
        games: 0,
        rate: 0,
        score: 0,
      })),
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
      turnOneSolRing: [],
      runs: [],
      nights: {
        busiest: [],
        calendar: [],
        weekdays: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, nights: 0 })),
        favoriteWeekday: null,
      },
    });
  });
});
