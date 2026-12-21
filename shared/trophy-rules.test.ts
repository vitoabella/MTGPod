import { describe, expect, it } from "vitest";

import type { ManaColor } from "./api";
import { BUILT_TROPHIES } from "./trophies";
import {
  evaluateTrophies,
  gameThatCompletedTier,
  supportedTier,
  trophyGames,
  type TrophyRuleGame,
  type TrophyRulePlayer,
  type TrophyRuleSeat,
} from "./trophy-rules";

const ROSTER: TrophyRulePlayer[] = [
  { id: "p1" },
  { id: "p2" },
  { id: "p3" },
  { id: "p4" },
  { id: "p5" },
];

const POD_TROPHIES = BUILT_TROPHIES.filter((trophy) => trophy.owner === "pod");
const PLAYER_TROPHIES = BUILT_TROPHIES.filter((trophy) => trophy.owner === "player");

let clock = 0;

function commander(id: string, colorIdentity: ManaColor[] = []) {
  return { id, colorIdentity };
}

function seat(
  playerId: string,
  card: { id: string; colorIdentity: ManaColor[] } | null = null,
  turnOneSolRing = false,
): TrophyRuleSeat {
  return { playerId, commander: card, turnOneSolRing };
}

function makeGame(overrides: Partial<TrophyRuleGame> = {}): TrophyRuleGame {
  clock += 1;
  return {
    id: `g${clock}`,
    playedOn: "2027-01-05",
    createdAt: new Date(Date.UTC(2027, 0, 1, 12, 0, clock)).toISOString(),
    winnerId: "p1",
    table: [seat("p1"), seat("p2"), seat("p3")],
    flavor: [],
    howWon: null,
    oneSidedness: null,
    turnCount: 8,
    ...overrides,
  };
}

/** A fresh determinism reset between tests, so ids are easy to reason about. */
function reset() {
  clock = 0;
}

function countGames(count: number, make: (index: number) => Partial<TrophyRuleGame> = () => ({})) {
  return Array.from({ length: count }, (_, index) => makeGame(make(index)));
}

function podTier(id: string, games: TrophyRuleGame[], roster: TrophyRulePlayer[] = ROSTER) {
  return supportedTier(id, null, roster, games);
}

function playerTier(
  id: string,
  playerId: string,
  games: TrophyRuleGame[],
  roster: TrophyRulePlayer[] = ROSTER,
) {
  return supportedTier(id, playerId, roster, games);
}

describe("pod trophies", () => {
  it("Rule 0 needs the pod's first game", () => {
    reset();
    expect(podTier("rule-0", [])).toBe(-1);
    expect(podTier("rule-0", [makeGame()])).toBe(0);
  });

  it("The 99 counts every game at 10, 50, 100 and 500", () => {
    reset();
    expect(podTier("the-99", countGames(9))).toBe(-1);
    expect(podTier("the-99", countGames(10))).toBe(0);
    expect(podTier("the-99", countGames(49))).toBe(0);
    expect(podTier("the-99", countGames(50))).toBe(1);
    expect(podTier("the-99", countGames(100))).toBe(2);
    expect(podTier("the-99", countGames(499))).toBe(2);
    expect(podTier("the-99", countGames(500))).toBe(3);
  });

  it("Elder Dragon counts seasons, not games", () => {
    reset();
    // One day in each of ten seasons, from Season 1.
    const seasonDates = [
      "2027-01-05",
      "2027-05-05",
      "2027-09-05",
      "2028-01-05",
      "2028-05-05",
      "2028-09-05",
      "2029-01-05",
      "2029-05-05",
      "2029-09-05",
      "2030-01-05",
    ];
    const four = seasonDates.slice(0, 4).map((playedOn) => makeGame({ playedOn }));
    expect(podTier("elder-dragon", four)).toBe(-1);

    const five = seasonDates.slice(0, 5).map((playedOn) => makeGame({ playedOn }));
    expect(podTier("elder-dragon", five)).toBe(0);

    // Many games in one season still count as one season.
    const manyInOne = countGames(30).map((game) => ({ ...game, playedOn: "2027-01-05" }));
    expect(podTier("elder-dragon", manyInOne)).toBe(-1);

    const ten = seasonDates.map((playedOn) => makeGame({ playedOn }));
    expect(podTier("elder-dragon", ten)).toBe(1);
  });

  it("Command Zone counts different commanders in any seat", () => {
    reset();
    const withCommanders = (count: number) =>
      countGames(count, (index) => ({
        table: [seat("p1", commander(`cmd-${index}`, ["G"]))],
      }));

    expect(podTier("command-zone", withCommanders(9))).toBe(-1);
    expect(podTier("command-zone", withCommanders(10))).toBe(0);
    expect(podTier("command-zone", withCommanders(20))).toBe(1);
    expect(podTier("command-zone", withCommanders(40))).toBe(2);
    expect(podTier("command-zone", withCommanders(75))).toBe(3);

    // The same commander in several seats and games counts once; empty seats never count.
    const repeated = [
      makeGame({
        table: [
          seat("p1", commander("cmd-same", ["G"])),
          seat("p2", commander("cmd-same", ["G"])),
          seat("p3", null),
        ],
      }),
    ];
    expect(podTier("command-zone", repeated)).toBe(-1);
  });

  it("WUBRG needs five colored seats that together cover all five colors", () => {
    reset();
    const fiveSeats = makeGame({
      table: [
        seat("p1", commander("a", ["W"])),
        seat("p2", commander("b", ["U"])),
        seat("p3", commander("c", ["B"])),
        seat("p4", commander("d", ["R"])),
        seat("p5", commander("e", ["G"])),
      ],
    });
    expect(podTier("wubrg", [fiveSeats])).toBe(0);

    // Five colored seats, but only four colors.
    const fourColors = makeGame({
      table: [
        seat("p1", commander("a", ["W"])),
        seat("p2", commander("b", ["U"])),
        seat("p3", commander("c", ["B"])),
        seat("p4", commander("d", ["R"])),
        seat("p5", commander("e", ["W"])),
      ],
    });
    expect(podTier("wubrg", [fourColors])).toBe(-1);

    // All five colors, but only four colored seats.
    const fourSeats = makeGame({
      table: [
        seat("p1", commander("a", ["W"])),
        seat("p2", commander("b", ["U"])),
        seat("p3", commander("c", ["B"])),
        seat("p4", commander("d", ["R", "G"])),
        seat("p5", null),
      ],
    });
    expect(podTier("wubrg", [fourSeats])).toBe(-1);
  });

  it("Anyone Can Win needs a roster of at least 3 and a season where everyone wins", () => {
    reset();
    const threeWinners = [
      makeGame({ playedOn: "2027-01-04", winnerId: "p1" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p2" }),
      makeGame({ playedOn: "2027-01-06", winnerId: "p3" }),
    ];
    expect(podTier("anyone-can-win", threeWinners, ROSTER.slice(0, 3))).toBe(0);

    // p4 is on the roster but never wins that season.
    expect(podTier("anyone-can-win", threeWinners)).toBe(-1);

    // A small roster does not qualify, even when everyone wins.
    expect(podTier("anyone-can-win", threeWinners, ROSTER.slice(0, 2))).toBe(-1);

    // Wins spread across two seasons do not add up.
    const split = [
      makeGame({ playedOn: "2027-01-04", winnerId: "p1" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p2" }),
      makeGame({ playedOn: "2027-05-05", winnerId: "p3" }),
    ];
    expect(podTier("anyone-can-win", split, ROSTER.slice(0, 3))).toBe(-1);
  });

  it("Arch Nemesis counts shared tables at 10, 25 and 50", () => {
    reset();
    const shared = (count: number) =>
      countGames(count, () => ({ table: [seat("p1"), seat("p2")] }));

    expect(podTier("arch-nemesis", shared(9))).toBe(-1);
    expect(podTier("arch-nemesis", shared(10))).toBe(0);
    expect(podTier("arch-nemesis", shared(25))).toBe(1);
    expect(podTier("arch-nemesis", shared(50))).toBe(2);

    // Several pairs meeting at one big table adds a game to every pair.
    const bigTables = countGames(5, () => ({
      table: [seat("p1"), seat("p2"), seat("p3"), seat("p4"), seat("p5")],
    }));
    expect(podTier("arch-nemesis", bigTables)).toBe(-1);
  });

  it("Hat Trick needs one day with 3 games and 3 or 5 different winners", () => {
    reset();
    const twoWinners = [
      makeGame({ playedOn: "2027-01-05", winnerId: "p1" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p2" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p1" }),
    ];
    expect(podTier("hat-trick", twoWinners)).toBe(-1);

    const threeWinners = [
      makeGame({ playedOn: "2027-01-05", winnerId: "p1" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p2" }),
      makeGame({ playedOn: "2027-01-05", winnerId: "p3" }),
    ];
    expect(podTier("hat-trick", threeWinners)).toBe(0);

    // Three games on a day, but the winners are spread across other days.
    const spread = [
      makeGame({ playedOn: "2027-01-05", winnerId: "p1" }),
      makeGame({ playedOn: "2027-01-06", winnerId: "p2" }),
      makeGame({ playedOn: "2027-01-07", winnerId: "p3" }),
    ];
    expect(podTier("hat-trick", spread)).toBe(-1);

    const fiveWinners = ["p1", "p2", "p3", "p4", "p5"].map((winnerId) =>
      makeGame({ playedOn: "2027-01-05", winnerId }),
    );
    expect(podTier("hat-trick", fiveWinners)).toBe(1);
  });

  it("Turn 1 Sol Ring counts games with the mark at 1, 10 and 25", () => {
    reset();
    const marked = (count: number) =>
      countGames(count, () => ({ table: [seat("p1", null, true), seat("p2")] }));

    expect(podTier("turn-1-sol-ring", marked(0))).toBe(-1);
    expect(podTier("turn-1-sol-ring", marked(1))).toBe(0);
    expect(podTier("turn-1-sol-ring", marked(9))).toBe(0);
    expect(podTier("turn-1-sol-ring", marked(10))).toBe(1);
    expect(podTier("turn-1-sol-ring", marked(25))).toBe(2);

    // The mark counts on any seat, not only the winner's.
    expect(
      podTier("turn-1-sol-ring", [
        makeGame({ winnerId: "p1", table: [seat("p1"), seat("p2", null, true)] }),
      ]),
    ).toBe(0);

    // An old game that carries only the old tag still counts.
    expect(podTier("turn-1-sol-ring", [makeGame({ flavor: ["Turn 1 Sol Ring"] })])).toBe(0);
    expect(podTier("turn-1-sol-ring", [makeGame({ table: [seat("p1"), seat("p2")] })])).toBe(-1);
  });

  it("Blowout counts a game once when both the score and the tag are there", () => {
    reset();
    const both = (count: number) =>
      countGames(count, () => ({ oneSidedness: 5, flavor: ["One-sided win"] }));

    expect(podTier("blowout", [])).toBe(-1);
    expect(podTier("blowout", [makeGame({ oneSidedness: 5 })])).toBe(0);
    expect(podTier("blowout", [makeGame({ flavor: ["One-sided win"] })])).toBe(0);
    expect(podTier("blowout", both(1))).toBe(0);
    expect(podTier("blowout", both(9))).toBe(0);
    expect(podTier("blowout", both(10))).toBe(1);
    expect(podTier("blowout", [makeGame({ oneSidedness: 4 })])).toBe(-1);
  });

  it("Down to the Wire counts one-sidedness 1", () => {
    reset();
    const tight = (count: number) => countGames(count, () => ({ oneSidedness: 1 }));
    expect(podTier("down-to-the-wire", tight(0))).toBe(-1);
    expect(podTier("down-to-the-wire", tight(1))).toBe(0);
    expect(podTier("down-to-the-wire", tight(9))).toBe(0);
    expect(podTier("down-to-the-wire", tight(10))).toBe(1);
    expect(podTier("down-to-the-wire", [makeGame({ oneSidedness: 2 })])).toBe(-1);
  });

  it("Saga counts games with a story at 1, 10, 25 and 50", () => {
    reset();
    const stories = (count: number) => countGames(count, () => ({ howWon: "A long story" }));
    expect(podTier("saga", stories(0))).toBe(-1);
    expect(podTier("saga", stories(1))).toBe(0);
    expect(podTier("saga", stories(10))).toBe(1);
    expect(podTier("saga", stories(25))).toBe(2);
    expect(podTier("saga", stories(50))).toBe(3);
    expect(podTier("saga", [makeGame({ howWon: null })])).toBe(-1);
    expect(podTier("saga", [makeGame({ howWon: "   " })])).toBe(-1);
  });

  it("Combo Off counts games ending on turn 7 or earlier", () => {
    reset();
    const fast = (count: number) => countGames(count, () => ({ turnCount: 7 }));
    expect(podTier("combo-off", fast(0))).toBe(-1);
    expect(podTier("combo-off", fast(1))).toBe(0);
    expect(podTier("combo-off", fast(5))).toBe(1);
    expect(podTier("combo-off", [makeGame({ turnCount: 8 })])).toBe(-1);
    expect(podTier("combo-off", [makeGame({ turnCount: null })])).toBe(-1);
  });

  it("Battlecruiser counts games ending on turn 15 or later", () => {
    reset();
    const slow = (count: number) => countGames(count, () => ({ turnCount: 15 }));
    expect(podTier("battlecruiser", slow(0))).toBe(-1);
    expect(podTier("battlecruiser", slow(1))).toBe(0);
    expect(podTier("battlecruiser", slow(5))).toBe(1);
    expect(podTier("battlecruiser", [makeGame({ turnCount: 14 })])).toBe(-1);
    expect(podTier("battlecruiser", [makeGame({ turnCount: null })])).toBe(-1);
  });
});

describe("player trophies", () => {
  it("First Win needs one win where the player was seated", () => {
    reset();
    const win = makeGame({ winnerId: "p1", table: [seat("p1"), seat("p2")] });
    expect(playerTier("first-win", "p1", [win])).toBe(0);
    expect(playerTier("first-win", "p2", [win])).toBe(-1);

    // A winner who is not at the table is not a win.
    const odd = makeGame({ winnerId: "p1", table: [seat("p2"), seat("p3")] });
    expect(playerTier("first-win", "p1", [odd])).toBe(-1);
  });

  it("Grinder counts the player's games at 10, 50, 100 and 250", () => {
    reset();
    const seated = (count: number) =>
      countGames(count, () => ({ table: [seat("p1"), seat("p2")] }));
    expect(playerTier("grinder", "p1", seated(9))).toBe(-1);
    expect(playerTier("grinder", "p1", seated(10))).toBe(0);
    expect(playerTier("grinder", "p1", seated(50))).toBe(1);
    expect(playerTier("grinder", "p1", seated(100))).toBe(2);
    expect(playerTier("grinder", "p1", seated(250))).toBe(3);
    expect(playerTier("grinder", "p1", countGames(10, () => ({ table: [seat("p2")] })))).toBe(-1);
  });

  it("Winner counts wins at 10, 25, 50 and 100", () => {
    reset();
    const wins = (count: number) =>
      countGames(count, () => ({ winnerId: "p1", table: [seat("p1"), seat("p2")] }));
    expect(playerTier("winner", "p1", wins(9))).toBe(-1);
    expect(playerTier("winner", "p1", wins(10))).toBe(0);
    expect(playerTier("winner", "p1", wins(25))).toBe(1);
    expect(playerTier("winner", "p1", wins(50))).toBe(2);
    expect(playerTier("winner", "p1", wins(100))).toBe(3);
  });

  it("On a Roll looks only at the player's own games and resets on a loss", () => {
    reset();
    const sequence = (results: boolean[]) =>
      results.map((won) =>
        makeGame({
          winnerId: won ? "p1" : "p2",
          table: [seat("p1"), seat("p2")],
        }),
      );

    expect(playerTier("on-a-roll", "p1", sequence([true, true]))).toBe(-1);
    expect(playerTier("on-a-roll", "p1", sequence([true, true, true]))).toBe(0);
    expect(playerTier("on-a-roll", "p1", sequence([true, true, false, true, true, true, true, true]))).toBe(1);

    // Games the player did not sit down for do not break the run.
    const withAbsences = [
      ...sequence([true, true]),
      makeGame({ table: [seat("p2"), seat("p3")], winnerId: "p2" }),
      ...sequence([true]),
    ];
    expect(playerTier("on-a-roll", "p1", withAbsences)).toBe(0);

    const ten = sequence(Array.from({ length: 10 }, () => true));
    expect(playerTier("on-a-roll", "p1", ten)).toBe(2);
  });

  it("Boogeyman needs every other roster player beaten in one season", () => {
    reset();
    const roster = ROSTER.slice(0, 4);
    const beatOne = (opponent: string, playedOn = "2027-01-05") =>
      makeGame({
        playedOn,
        winnerId: "p1",
        table: [seat("p1"), seat(opponent)],
      });

    const allThree = [beatOne("p2"), beatOne("p3"), beatOne("p4")];
    expect(playerTier("boogeyman", "p1", allThree, roster)).toBe(0);

    const missingOne = [beatOne("p2"), beatOne("p3")];
    expect(playerTier("boogeyman", "p1", missingOne, roster)).toBe(-1);

    // Split across two seasons, it does not add up.
    const split = [beatOne("p2", "2027-01-05"), beatOne("p3", "2027-05-05"), beatOne("p4", "2027-09-05")];
    expect(playerTier("boogeyman", "p1", split, roster)).toBe(-1);

    // A roster below 4 never qualifies.
    expect(playerTier("boogeyman", "p1", allThree, ROSTER.slice(0, 3))).toBe(-1);
  });

  it("Archenemy needs everyone who played that season at the winning table", () => {
    reset();
    const roster = ROSTER.slice(0, 3);
    const seasonGame = makeGame({
      playedOn: "2027-01-05",
      winnerId: "p1",
      table: [seat("p1"), seat("p2"), seat("p3")],
    });
    expect(playerTier("archenemy", "p1", [seasonGame], roster)).toBe(0);

    // p4 played that season, so the winning table is not the whole season.
    const withP4 = [
      seasonGame,
      makeGame({ playedOn: "2027-01-06", winnerId: "p4", table: [seat("p1"), seat("p4")] }),
    ];
    expect(playerTier("archenemy", "p1", withP4, ROSTER.slice(0, 4))).toBe(-1);

    // p4 only played another season, so the Archenemy game still counts.
    const otherSeason = [
      seasonGame,
      makeGame({ playedOn: "2027-05-06", winnerId: "p4", table: [seat("p1"), seat("p4")] }),
    ];
    expect(playerTier("archenemy", "p1", otherSeason, ROSTER.slice(0, 4))).toBe(0);

    expect(playerTier("archenemy", "p1", [seasonGame], ROSTER.slice(0, 2))).toBe(-1);
  });

  it("The General counts the player's wins with one commander at 10, 25 and 50", () => {
    reset();
    const winsWith = (counts: [string, number][]) => {
      const games: TrophyRuleGame[] = [];
      for (const [commanderId, count] of counts) {
        for (let index = 0; index < count; index += 1) {
          games.push(
            makeGame({
              winnerId: "p1",
              table: [seat("p1", commander(commanderId, ["G"])), seat("p2")],
            }),
          );
        }
      }
      return games;
    };

    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 9]]))).toBe(-1);
    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 10]]))).toBe(0);
    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 25]]))).toBe(1);
    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 50]]))).toBe(2);

    // Splitting wins across commanders uses the best one.
    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 9], ["cmd-b", 9]]))).toBe(-1);
    expect(playerTier("the-general", "p1", winsWith([["cmd-a", 12], ["cmd-b", 9]]))).toBe(0);

    // A win with no recorded commander never counts.
    const noCommander = countGames(10, () => ({
      winnerId: "p1",
      table: [seat("p1", null), seat("p2")],
    }));
    expect(playerTier("the-general", "p1", noCommander)).toBe(-1);
  });

  it("Brewer counts different commanders the player won with", () => {
    reset();
    const winsWith = (count: number) =>
      countGames(count, (index) => ({
        winnerId: "p1",
        table: [seat("p1", commander(`cmd-${index}`, ["G"])), seat("p2")],
      }));

    expect(playerTier("brewer", "p1", winsWith(2))).toBe(-1);
    expect(playerTier("brewer", "p1", winsWith(3))).toBe(0);
    expect(playerTier("brewer", "p1", winsWith(5))).toBe(1);
    expect(playerTier("brewer", "p1", winsWith(10))).toBe(2);
    expect(playerTier("brewer", "p1", winsWith(20))).toBe(3);

    // Repeating a commander does not count twice; commanderless wins never count.
    const repeated = countGames(5, () => ({
      winnerId: "p1",
      table: [seat("p1", commander("cmd-a", ["G"])), seat("p2")],
    }));
    expect(playerTier("brewer", "p1", repeated)).toBe(-1);
  });
});

describe("evaluation and the completing game", () => {
  it("evaluates every built trophy for the pod and every player", () => {
    reset();
    const games = [makeGame()];
    const progress = evaluateTrophies(ROSTER, games);

    expect(progress).toHaveLength(POD_TROPHIES.length + PLAYER_TROPHIES.length * ROSTER.length);
    const ruleZero = progress.find(
      (entry) => entry.trophyId === "rule-0" && entry.owner === "pod",
    );
    expect(ruleZero?.tier).toBe(0);
    const firstWin = progress.find(
      (entry) => entry.trophyId === "first-win" && entry.playerId === "p1",
    );
    expect(firstWin?.tier).toBe(0);

    // A player who is not on the roster has no player trophies.
    expect(supportedTier("first-win", "stranger", ROSTER, games)).toBe(-1);
    // A pod trophy cannot be asked for a player owner.
    expect(supportedTier("rule-0", "p1", ROSTER, games)).toBe(-1);
  });

  it("finds the first game that completed a step, in play order", () => {
    reset();
    const games = countGames(12).map((game, index) => ({
      ...game,
      id: `game-${index + 1}`,
      playedOn: `2027-01-${String(index + 1).padStart(2, "0")}`,
    }));

    expect(gameThatCompletedTier("the-99", null, ROSTER, [...games].reverse(), 0)).toBe("game-10");
    expect(gameThatCompletedTier("the-99", null, ROSTER, games, -1)).toBeNull();
    expect(gameThatCompletedTier("rule-0", null, ROSTER, games, 0)).toBe("game-1");
    expect(gameThatCompletedTier("the-99", null, ROSTER, games, 1)).toBeNull();
  });

  it("orders games by day of play and then by when they were recorded", () => {
    reset();
    const lateRecorded = makeGame({
      id: "late",
      playedOn: "2027-01-02",
      createdAt: "2027-01-02T20:00:00.000Z",
      winnerId: "p2",
    });
    const earlyRecorded = makeGame({
      id: "early",
      playedOn: "2027-01-02",
      createdAt: "2027-01-02T10:00:00.000Z",
      winnerId: "p1",
    });
    const firstDay = makeGame({
      id: "first-day",
      playedOn: "2027-01-01",
      createdAt: "2027-01-01T23:00:00.000Z",
      winnerId: "p2",
    });

    // The first p1 win is "early", even though the input is out of order.
    expect(
      gameThatCompletedTier("first-win", "p1", ROSTER, [lateRecorded, firstDay, earlyRecorded], 0),
    ).toBe("early");
  });
});

describe("Season 0", () => {
  it("earns nothing: its games support no trophy and add to no count", () => {
    reset();
    const before = countGames(30, () => ({ playedOn: "2026-06-15" }));

    // Thirty games in 2026 are no game at all as far as the trophies go.
    expect(podTier("rule-0", before)).toBe(-1);
    expect(podTier("the-99", before)).toBe(-1);
    expect(playerTier("first-win", "p1", before)).toBe(-1);
    expect(playerTier("grinder", "p1", before)).toBe(-1);
    expect(evaluateTrophies(ROSTER, before).every((progress) => progress.tier === -1)).toBe(true);
    expect(trophyGames(before)).toEqual([]);
  });

  it("is left out of the counts that a later season's games reach", () => {
    reset();
    // Nine games in Season 0 and one in Season 1: Rule 0 is earned by the one, The 99 by none of them.
    const games = [...countGames(9, () => ({ playedOn: "2026-03-03" })), makeGame({ playedOn: "2027-02-02" })];

    expect(podTier("rule-0", games)).toBe(0);
    expect(podTier("the-99", games)).toBe(-1);
    expect(gameThatCompletedTier("rule-0", null, ROSTER, games, 0)).toBe("g10");
    expect(trophyGames(games).map((game) => game.id)).toEqual(["g10"]);
  });

  it("is not one of Elder Dragon's seasons, and a win in it is not a first win", () => {
    reset();
    const seasons = ["2026-01-05", "2027-01-05", "2027-05-05", "2027-09-05", "2028-01-05", "2028-05-05"].map((playedOn) =>
      makeGame({ playedOn }),
    );
    // Five seasons count, not six.
    expect(podTier("elder-dragon", seasons)).toBe(0);

    const wonInSeasonZero = makeGame({ playedOn: "2026-12-31", winnerId: "p2", table: [seat("p1"), seat("p2"), seat("p3")] });
    expect(playerTier("first-win", "p2", [wonInSeasonZero])).toBe(-1);
  });
});
