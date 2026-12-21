import { describe, expect, it } from "vitest";

import type { AccountDeck, GameRecord } from "@shared/api";
import { computeAccountPerformance } from "@shared/stats";

import { bestSeason, currentSeasonId, deckNicknameFor, isCurrentSeason, seasonCells, seasonName, turnsLabel } from "@/lib/account-stats-view";

const season = (seasonId: string, games: number, wins: number) => ({ seasonId, games, wins, rate: games === 0 ? 0 : wins / games });

describe("what My profile says about an account's performance", () => {
  it("names a season by its calendar span, or by its id when it is not on the calendar", () => {
    expect(seasonName("2027-09")).toBe("Sep–Dec 2027");
    expect(seasonName("not-a-season")).toBe("not-a-season");
  });

  it("knows the season that is running now", () => {
    expect(currentSeasonId(new Date(Date.UTC(2027, 11, 20)))).toBe("2027-09");
    expect(currentSeasonId(new Date(Date.UTC(2027, 4, 1)))).toBe("2027-05");
    expect(isCurrentSeason("2027-09", new Date(Date.UTC(2027, 9, 1)))).toBe(true);
    expect(isCurrentSeason("2027-05", new Date(Date.UTC(2027, 9, 1)))).toBe(false);
  });

  it("picks the best season among those with ten games or more, by rate, then games, then the newer one", () => {
    const seasons = [
      season("2027-09", 11, 4),
      season("2027-05", 10, 5),
      season("2027-01", 12, 6),
      season("2026-01", 2, 2),
    ];
    // 2027-05 and 2027-01 tie on rate; the one with more games wins.
    expect(bestSeason(seasons)?.seasonId).toBe("2027-01");
    // A season with fewer than ten games never counts, however perfect it is, unless the floor is lowered.
    expect(bestSeason([season("2026-01", 2, 2)])).toBeNull();
    expect(bestSeason([season("2026-01", 2, 2)], 1)?.seasonId).toBe("2026-01");
    expect(bestSeason([])).toBeNull();
  });

  it("fills whole cells for a season's rate and names a turn with one decimal", () => {
    expect(seasonCells(season("2027-09", 3, 1))).toBe(3);
    expect(seasonCells(season("2027-09", 0, 0))).toBe(0);
    expect(turnsLabel(9)).toBe("9.0");
    expect(turnsLabel(null)).toBe("—");
  });

  it("finds the nickname of the deck built around a commander", () => {
    const decks = [
      { id: "d1", nickname: "Krenko goad", link: null, commander: { id: "krenko", name: "Krenko, Mob Boss" } },
      { id: "d2", nickname: null, link: null, commander: { id: "zur", name: "Zur the Enchanter" } },
    ] as unknown as AccountDeck[];
    expect(deckNicknameFor(decks, "krenko")).toBe("Krenko goad");
    expect(deckNicknameFor(decks, "zur")).toBeNull();
    expect(deckNicknameFor(decks, "edgar")).toBeNull();
  });
});

describe("an account's performance over every pod", () => {
  const commander = { id: "krenko", name: "Krenko, Mob Boss" };
  const game = (playedOn: string, winnerId: string, seat: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    id: `${playedOn}-${winnerId}`,
    playedOn,
    createdAt: `${playedOn}T00:00:00.000Z`,
    winnerId,
    table: [
      { playerId: "me", commander: commander, turnOneSolRing: false, ...seat },
      { playerId: "you", commander: null, turnOneSolRing: false },
    ],
    flavor: [],
    howWon: null,
    oneSidedness: 3,
    notes: null,
    turnCount: 10,
    bracket: 3,
    awards: [],
    ...extra,
  });

  it("counts a run of wins across seasons in play order, and ignores games the account missed", () => {
    const games = [
      game("2027-09-03", "me", {}),
      game("2027-05-12", "me", {}, { oneSidedness: 5, turnCount: 8 }),
      game("2027-05-20", "you", {}),
      game("2027-09-10", "me", { turnOneSolRing: true }, { turnCount: null }),
      // A game without the account's seat changes nothing, wherever it falls.
      { ...game("2027-09-11", "you", {}), table: [{ playerId: "you", commander: null, turnOneSolRing: false }] },
    ] as unknown as GameRecord[];
    const performance = computeAccountPerformance(new Set(["me"]), games);
    expect(performance.longestWinRun).toBe(2);
    expect(performance.solRings).toBe(1);
    // Only the two wins with a recorded turn are averaged; every win was scored.
    expect(performance.winTurn).toBe(9);
    expect(performance.winOneSidedness).toBeCloseTo(11 / 3, 10);
    expect(performance.seasons.map((entry) => [entry.seasonId, entry.games, entry.wins])).toEqual([
      ["2027-09", 2, 2],
      ["2027-05", 2, 1],
    ]);
    expect(performance.commanders).toEqual([
      expect.objectContaining({ commander, games: 4, wins: 3, rate: 0.75, winTurn: 9, winOneSidedness: 11 / 3 }),
    ]);
  });

  it("gives an account with no games empty performance rather than missing figures", () => {
    expect(computeAccountPerformance(new Set(["me"]), [])).toEqual({
      seasons: [],
      commanders: [],
      solRings: 0,
      longestWinRun: 0,
      winTurn: null,
      winOneSidedness: null,
    });
  });
});
