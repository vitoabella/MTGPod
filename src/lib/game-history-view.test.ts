import { describe, expect, it } from "vitest";

import {
  DEFAULT_HISTORY_CHOICES,
  HISTORY_PAGE_SIZE,
  groupGamesByMonth,
  hasHistoryChoices,
  moreGamesLabel,
  monthLabelOf,
  pageGames,
  queryOpensDetail,
  readHistoryChoices,
  readSeasonParam,
  toGameFilter,
  toGameHistoryQuery,
  usesMonthHeadings,
  writeHistoryChoices,
  writeSeasonParam,
  type HistoryChoices,
} from "./game-history-view";
import { EMPTY_BANNER, LIMITS, type GameRecord, type PlayerSummary } from "@shared/api";

function filled(): HistoryChoices {
  return {
    allSeasons: true,
    query: "poison counters",
    playerId: "p-priya",
    flavor: "One-sided win",
    minTurn: 3,
    maxTurn: 9,
    sort: "wildest",
  };
}

describe("history choices in the address", () => {
  it("takes the defaults from an empty address", () => {
    expect(readHistoryChoices(new URLSearchParams())).toEqual(DEFAULT_HISTORY_CHOICES);
  });

  it("round-trips every choice and keeps the season parameter", () => {
    const params = new URLSearchParams("season=2026-09&keep=this");
    const written = writeHistoryChoices(params, filled());
    expect(written.get("season")).toBe("2026-09");
    expect(written.get("keep")).toBe("this");
    expect(readHistoryChoices(written)).toEqual(filled());
  });

  it("drops default choices from the address", () => {
    const written = writeHistoryChoices(new URLSearchParams("season=2026-05&q=old&player=p"), DEFAULT_HISTORY_CHOICES);
    expect(written.toString()).toBe("season=2026-05");
  });

  it("ignores unknown flavors, sorts and out-of-range turns", () => {
    const choices = readHistoryChoices(
      new URLSearchParams("flavor=Not%20a%20tag&sort=sideways&minTurn=0&maxTurn=100"),
    );
    expect(choices.flavor).toBeNull();
    expect(choices.sort).toBe("newest");
    expect(choices.minTurn).toBeNull();
    expect(choices.maxTurn).toBeNull();
  });

  it("keeps the search within the shared limit", () => {
    const choices = readHistoryChoices(new URLSearchParams(`q=${"x".repeat(LIMITS.gameSearch + 20)}`));
    expect(choices.query).toHaveLength(LIMITS.gameSearch);
  });

  it("knows when anything is set", () => {
    expect(hasHistoryChoices(DEFAULT_HISTORY_CHOICES)).toBe(false);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, query: "  " })).toBe(false);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, query: "sol ring" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, allSeasons: true })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, sort: "oldest" })).toBe(true);
  });
});

describe("the season in the address", () => {
  it("accepts only a season the pod has", () => {
    const params = new URLSearchParams("season=2026-05");
    expect(readSeasonParam(params, ["2026-09", "2026-05"])).toBe("2026-05");
    expect(readSeasonParam(params, ["2026-09"])).toBeNull();
    expect(readSeasonParam(new URLSearchParams(), ["2026-09"])).toBeNull();
  });

  it("writes and removes one without disturbing history choices", () => {
    const params = new URLSearchParams("scope=all&q=sol");
    expect(writeSeasonParam(params, "2026-05").toString()).toBe("scope=all&q=sol&season=2026-05");
    expect(writeSeasonParam(params, null).toString()).toBe("scope=all&q=sol");
  });
});

describe("turning choices into requests", () => {
  it("makes the filter for the shared matching rules", () => {
    expect(toGameFilter(filled(), "2026-09")).toEqual({
      seasonId: null,
      query: "poison counters",
      playerId: "p-priya",
      flavor: "One-sided win",
      minTurn: 3,
      maxTurn: 9,
    });
    expect(toGameFilter({ ...DEFAULT_HISTORY_CHOICES }, "2026-09").seasonId).toBe("2026-09");
  });

  it("builds the API query with omitted blank optionals", () => {
    expect(toGameHistoryQuery(filled(), "2026-09")).toEqual({
      season: null,
      q: "poison counters",
      playerId: "p-priya",
      flavor: "One-sided win",
      minTurn: 3,
      maxTurn: 9,
      sort: "wildest",
    });

    expect(toGameHistoryQuery({ ...DEFAULT_HISTORY_CHOICES, query: "   " }, "2026-05")).toEqual({
      season: "2026-05",
      q: undefined,
      playerId: undefined,
      flavor: undefined,
      minTurn: undefined,
      maxTurn: undefined,
      sort: "newest",
    });
  });
});

const SAM: PlayerSummary = {
  id: "sam",
  name: "Sam",
  commander: null,
  claimed: false,
  tagline: null,
  accent: null,
  banner: EMPTY_BANNER,
};

const ALEX: PlayerSummary = {
  id: "alex",
  name: "Alex",
  commander: null,
  claimed: false,
  tagline: null,
  accent: null,
  banner: EMPTY_BANNER,
};

const HISTORY_PLAYERS = [SAM, ALEX];

function historyGame(index: number, playedOn: string, extra: Partial<GameRecord> = {}): GameRecord {
  return {
    id: `g-${index}`,
    playedOn,
    createdAt: `${playedOn}T20:00:00.000Z`,
    winnerId: "sam",
    table: [
      { playerId: "sam", commander: null },
      { playerId: "alex", commander: null },
    ],
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 6,
    bracket: null,
    awards: [],
    ...extra,
  };
}

describe("paging a long history", () => {
  const games = Array.from({ length: 37 }, (_, index) =>
    historyGame(index, `2026-12-${String(28 - (index % 28)).padStart(2, "0")}`),
  );

  it("shows twenty at a time", () => {
    expect(HISTORY_PAGE_SIZE).toBe(20);
    expect(pageGames(games, HISTORY_PAGE_SIZE)).toHaveLength(20);
    expect(pageGames(games, 40)).toHaveLength(37);
    expect(pageGames(games, 0)).toHaveLength(0);
  });

  it("counts what the next press adds", () => {
    expect(moreGamesLabel(37 - 20)).toBe("Show 17 more");
    expect(moreGamesLabel(45)).toBe("Show 20 more");
    expect(moreGamesLabel(0)).toBe("Show 0 more");
  });
});

describe("month headings", () => {
  const games = [
    historyGame(1, "2026-12-14"),
    historyGame(2, "2026-12-03"),
    historyGame(3, "2026-11-26"),
    historyGame(4, "2026-11-05"),
  ];

  it("groups a dated list by month, in order", () => {
    const groups = groupGamesByMonth(games);
    expect(groups.map((group) => group.label)).toEqual(["December 2026", "November 2026"]);
    expect(groups[0]?.games).toHaveLength(2);
    expect(groups[1]?.games[0]?.id).toBe("g-3");
  });

  it("labels months in full", () => {
    expect(monthLabelOf("2026-12")).toBe("December 2026");
    expect(monthLabelOf("2025-01")).toBe("January 2025");
  });

  it("only separates months when the list is in date order", () => {
    expect(usesMonthHeadings("newest")).toBe(true);
    expect(usesMonthHeadings("oldest")).toBe(true);
    expect(usesMonthHeadings("longest")).toBe(false);
    expect(usesMonthHeadings("closest")).toBe(false);
  });
});

describe("a row that opens because of the search", () => {
  const flavored = historyGame(1, "2026-12-14", {
    flavor: ["Turn 1 Sol Ring"],
    howWon: "Poison counters",
    notes: "The last game of the night.",
    bracket: 4,
  });

  it("does not open for words the closed row already shows", () => {
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "sam")).toBe(false);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "alex")).toBe(false);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "turn 6")).toBe(false);
  });

  it("opens for words that live only in the detail", () => {
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "sol ring")).toBe(true);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "poison")).toBe(true);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "last game")).toBe(true);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "night")).toBe(true);
  });

  it("opens when one of several matched words is only in the detail", () => {
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "sam poison")).toBe(true);
  });

  it("does not open a game the search does not match, or an empty search", () => {
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "maya")).toBe(false);
    expect(queryOpensDetail(flavored, HISTORY_PLAYERS, "   ")).toBe(false);
  });
});
