import { describe, expect, it } from "vitest";

import {
  averageBracketLine,
  firstSeasonLine,
  formatAverageBracket,
  longestRunText,
  mostWinsLine,
  ordinal,
  percentileFromTop,
  podPlaceCell,
  rarityText,
  topWinRateText,
} from "./pod-record-view";
import type { GameRecord, PlayerSummary } from "@shared/api";
import { computePodOverview } from "@shared/stats";

const SAM: PlayerSummary = {
  id: "sam",
  name: "Sam",
  commander: null,
 decks: [],
  claimed: false,
  tagline: null,
  accent: null,
  card: null,
  progress: null,
};

const ALEX: PlayerSummary = {
  id: "alex",
  name: "Alex",
  commander: null,
 decks: [],
  claimed: false,
  tagline: null,
  accent: null,
  card: null,
  progress: null,
};

const PLAYERS = [SAM, ALEX];

function game(id: string, playedOn: string, winnerId: string, bracket: number | null): GameRecord {
  return {
    id,
    playedOn,
    createdAt: `${playedOn}T20:00:00.000Z`,
    winnerId,
    table: PLAYS,
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 6,
    bracket,
    awards: [],
  };
}

const PLAYS = PLAYERS.map((player) => ({
  playerId: player.id,
  commander: null,
  turnOneSolRing: false,
}));

const NO_TROPHIES = { awards: [], points: { pod: 0, players: {} }, rarity: { rankedPods: 0, podsByTrophy: {} } };

describe("a new pod's record", () => {
  const overview = computePodOverview({ players: PLAYERS, games: [], trophies: NO_TROPHIES });

  it("counts nothing and says what it needs", () => {
    expect(overview.games).toBe(0);
    expect(overview.seasons).toBe(0);
    expect(overview.firstSeason).toBeNull();
    expect(overview.mostWins).toBeNull();
    expect(formatAverageBracket(overview.averageBracket)).toBeNull();
    expect(averageBracketLine(overview.bracketGames)).toBe("Not recorded yet");
    expect(firstSeasonLine(overview.firstSeason)).toBeNull();
    expect(podPlaceCell(null)).toEqual({ percent: null, line: "Needs 5 games to rank" });
    expect(topWinRateText(null, overview.topWinRate)).toBe("Needs 10 games");
    expect(longestRunText(null, overview.longestRun)).toBe("Needs 3 wins in a row");
    expect(rarityText(0, 0)).toBeNull();
  });
});

describe("a pod with few games", () => {
  const games = [
    game("g1", "2026-01-09", "sam", 3),
    game("g2", "2026-01-09", "sam", 4),
    game("g3", "2026-01-16", "alex", null),
  ];
  const overview = computePodOverview({ players: PLAYERS, games, trophies: NO_TROPHIES });

  it("averages only the games that have a bracket", () => {
    expect(overview.bracketGames).toBe(2);
    expect(formatAverageBracket(overview.averageBracket)).toBe("3.5");
    expect(averageBracketLine(overview.bracketGames)).toBe("From 2 games with a bracket");
  });

  it("names the pod's first season and the most wins share", () => {
    expect(firstSeasonLine(overview.firstSeason)).toBe("Since January 2026");
    expect(overview.mostWins && mostWinsLine(overview.mostWins)).toBe("67% of all wins");
  });

  it("holds back the figures that need more games", () => {
    expect(overview.topWinRate).toBeNull();
    expect(topWinRateText("Sam", overview.topWinRate)).toBe("Needs 10 games");
    expect(overview.longestRun).toBeNull();
    expect(longestRunText("Sam", overview.longestRun)).toBe("Needs 3 wins in a row");
    expect(podPlaceCell(null)).toEqual({ percent: null, line: "Needs 5 games to rank" });
  });
});

describe("a pod with enough games", () => {
  const games = Array.from({ length: 10 }, (_, index) =>
    game(`g${index}`, `2027-09-${String(index + 1).padStart(2, "0")}`, "sam", 3),
  );
  const overview = computePodOverview({ players: PLAYERS, games, trophies: NO_TROPHIES });

  it("prints the win rate, the run and the place among pods", () => {
    expect(topWinRateText("Sam", overview.topWinRate)).toBe("Sam · 100%");
    expect(longestRunText("Sam", overview.longestRun)).toBe("Sam · 10");
    expect(podPlaceCell({ rank: 2, pods: 14 })).toEqual({ percent: 15, line: "2nd of 14 pods" });
    expect(podPlaceCell({ rank: 11, pods: 14 })).toEqual({ percent: 79, line: "11th of 14 pods" });
    expect(podPlaceCell({ rank: 3, pods: 20 })).toEqual({ percent: 15, line: "3rd of 20 pods" });
  });

  it("names the first season", () => {
    expect(firstSeasonLine(overview.firstSeason)).toBe("Since September 2027");
  });
});

describe("bracket names and rarity words", () => {
  it("counts rarity only once enough pods are ranked", () => {
    expect(rarityText(2, 14)).toBe("Held by 2 of 14 pods");
    expect(rarityText(0, 14)).toBe("Held by 0 of 14 pods");
    expect(rarityText(2, 4)).toBeNull();
    expect(rarityText(null, 14)).toBeNull();
    expect(rarityText(1, 5)).toBe("Held by 1 of 5 pods");
  });

  it("says the pod's oldest month in full", () => {
    expect(firstSeasonLine("2026-01")).toBe("Since January 2026");
    expect(firstSeasonLine("2027-09")).toBe("Since September 2027");
    expect(firstSeasonLine("not-a-season")).toBeNull();
  });

  it("counts places the way a score table does", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(3)).toBe("3rd");
    expect(ordinal(4)).toBe("4th");
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(21)).toBe("21st");
  });

  it("turns a place into a percentile from the top, rounded up and never zero", () => {
    expect(percentileFromTop(1, 14)).toBe(8);
    expect(percentileFromTop(14, 14)).toBe(100);
    expect(percentileFromTop(1, 500)).toBe(1);
    expect(percentileFromTop(1, 0)).toBe(100);
  });
});
