import { describe, expect, it } from "vitest";

import {
  DEFAULT_HISTORY_CHOICES,
  HISTORY_PAGE_SIZE,
  groupGamesByMonth,
  hasHistoryChoices,
  historySeasonFromScope,
  historySeasonId,
  historySeasonLabel,
  historySeasonScope,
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
import { LIMITS, type GameRecord, type PlayerSummary } from "@shared/api";

const SEASONS = ["2026-09", "2026-05", "2026-01"];

function filled(): HistoryChoices {
  return {
    season: { kind: "all" },
    query: "poison counters",
    playerId: "p-priya",
    winnerId: "p-sam",
    winnerCommanderId: "card-krenko",
    commanderId: "card-atraxa",
    minTurn: 3,
    maxTurn: 9,
    minOneSidedness: 2,
    maxOneSidedness: 4,
    sort: "wildest",
  };
}

describe("history choices in the address", () => {
  it("takes the defaults from an empty address", () => {
    expect(readHistoryChoices(new URLSearchParams(), SEASONS)).toEqual(DEFAULT_HISTORY_CHOICES);
  });

  it("round-trips every choice and keeps the season parameter", () => {
    const params = new URLSearchParams("season=2026-09&keep=this");
    const written = writeHistoryChoices(params, filled());
    expect(written.get("season")).toBe("2026-09");
    expect(written.get("keep")).toBe("this");
    expect(readHistoryChoices(written, SEASONS)).toEqual(filled());
  });

  it("drops default choices from the address", () => {
    const written = writeHistoryChoices(
      new URLSearchParams("season=2026-05&q=old&player=p&scope=all"),
      DEFAULT_HISTORY_CHOICES,
    );
    expect(written.toString()).toBe("season=2026-05");
  });

  it("ignores an old flavor parameter, unknown sorts and out-of-range turns", () => {
    const choices = readHistoryChoices(
      new URLSearchParams("flavor=Not%20a%20tag&sort=sideways&minTurn=0&maxTurn=100"),
      SEASONS,
    );
    expect(choices).toEqual({ ...DEFAULT_HISTORY_CHOICES, sort: "newest" });
    expect(choices.sort).toBe("newest");
    expect(choices.minTurn).toBeNull();
    expect(choices.maxTurn).toBeNull();
  });

  it("reads the winner, the commanders and the one-sidedness range, and ignores a score outside 1 to 5", () => {
    const choices = readHistoryChoices(
      new URLSearchParams("winner=p-sam&winnerCommander=card-krenko&commander=card-atraxa&minOneSidedness=2&maxOneSidedness=4"),
      SEASONS,
    );
    expect(choices).toMatchObject({
      winnerId: "p-sam",
      winnerCommanderId: "card-krenko",
      commanderId: "card-atraxa",
      minOneSidedness: 2,
      maxOneSidedness: 4,
    });
    expect(
      readHistoryChoices(new URLSearchParams("minOneSidedness=0&maxOneSidedness=6&winner="), SEASONS),
    ).toMatchObject({ minOneSidedness: null, maxOneSidedness: null, winnerId: null });
  });

  it("keeps the winner, the commanders and the one-sidedness range in the address", () => {
    const written = writeHistoryChoices(new URLSearchParams(), {
      ...DEFAULT_HISTORY_CHOICES,
      winnerId: "p-sam",
      commanderId: "card-krenko",
      maxOneSidedness: 3,
    });
    expect(written.toString()).toBe("winner=p-sam&commander=card-krenko&maxOneSidedness=3");
    // Clearing a choice takes its parameter out again.
    expect(writeHistoryChoices(written, DEFAULT_HISTORY_CHOICES).toString()).toBe("");
  });

  it("drops an old link's flavor parameter from the address", () => {
    const written = writeHistoryChoices(new URLSearchParams("flavor=One-sided%20win"), DEFAULT_HISTORY_CHOICES);
    expect(written.toString()).toBe("");
  });

  it("keeps the search within the shared limit", () => {
    const choices = readHistoryChoices(new URLSearchParams(`q=${"x".repeat(LIMITS.gameSearch + 20)}`), SEASONS);
    expect(choices.query).toHaveLength(LIMITS.gameSearch);
  });

  it("knows when a search, a filter or another sort is set", () => {
    expect(hasHistoryChoices(DEFAULT_HISTORY_CHOICES)).toBe(false);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, query: "  " })).toBe(false);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, query: "sol ring" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, playerId: "sam" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, winnerId: "sam" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, winnerCommanderId: "krenko" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, commanderId: "krenko" })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, maxOneSidedness: 3 })).toBe(true);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, sort: "oldest" })).toBe(true);
  });

  it("does not count the season on show as a filter", () => {
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "all" } })).toBe(false);
    expect(hasHistoryChoices({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "one", id: "2026-01" } })).toBe(false);
  });
});

describe("the history's own season", () => {
  it("follows the page's season until another one or every season is chosen", () => {
    expect(historySeasonFromScope(null, SEASONS)).toEqual({ kind: "page" });
    expect(historySeasonFromScope("", SEASONS)).toEqual({ kind: "page" });
    expect(historySeasonFromScope("all", SEASONS)).toEqual({ kind: "all" });
    expect(historySeasonFromScope("2026-01", SEASONS)).toEqual({ kind: "one", id: "2026-01" });
  });

  it("ignores a season the pod does not have", () => {
    expect(historySeasonFromScope("2024-01", SEASONS)).toEqual({ kind: "page" });
  });

  it("spells the season for the address and reads it back", () => {
    for (const season of [{ kind: "page" }, { kind: "all" }, { kind: "one", id: "2026-05" }] as const) {
      expect(historySeasonFromScope(historySeasonScope(season), SEASONS)).toEqual(season);
    }
    const written = writeHistoryChoices(new URLSearchParams("season=2026-09"), {
      ...DEFAULT_HISTORY_CHOICES,
      season: { kind: "one", id: "2026-01" },
    });
    expect(written.toString()).toBe("season=2026-09&scope=2026-01");
    expect(readHistoryChoices(written, SEASONS).season).toEqual({ kind: "one", id: "2026-01" });
  });

  it("names the season the history reads, beside the page's season", () => {
    const page = { label: "Sep–Dec 2026" };
    expect(historySeasonId(DEFAULT_HISTORY_CHOICES, "2026-09")).toBe("2026-09");
    // A page on All time has no single season, so the history that follows it shows every season.
    expect(historySeasonId(DEFAULT_HISTORY_CHOICES, "all")).toBeNull();
    expect(historySeasonId({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "all" } }, "2026-09")).toBeNull();
    expect(
      historySeasonId({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "one", id: "2026-01" } }, "2026-09"),
    ).toBe("2026-01");
    expect(historySeasonLabel(DEFAULT_HISTORY_CHOICES, page)).toBe("Sep–Dec 2026");
    expect(historySeasonLabel({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "all" } }, page)).toBe("Every season");
    expect(
      historySeasonLabel({ ...DEFAULT_HISTORY_CHOICES, season: { kind: "one", id: "2026-05" } }, page),
    ).toBe("May–Aug 2026");
  });
});

describe("the season in the address", () => {
  it("accepts only a season the pod has, and always All time", () => {
    const params = new URLSearchParams("season=2026-05");
    expect(readSeasonParam(params, ["2026-09", "2026-05"])).toBe("2026-05");
    expect(readSeasonParam(params, ["2026-09"])).toBeNull();
    expect(readSeasonParam(new URLSearchParams(), ["2026-09"])).toBeNull();
    expect(readSeasonParam(new URLSearchParams("season=all"), ["2026-09"])).toBe("all");
    expect(readSeasonParam(new URLSearchParams("season=all"), [])).toBe("all");
  });

  it("writes and removes one without disturbing history choices", () => {
    const params = new URLSearchParams("scope=all&q=sol");
    expect(writeSeasonParam(params, "2026-05").toString()).toBe("scope=all&q=sol&season=2026-05");
    expect(writeSeasonParam(params, "all").toString()).toBe("scope=all&q=sol&season=all");
    expect(writeSeasonParam(params, null).toString()).toBe("scope=all&q=sol");
  });
});

describe("turning choices into requests", () => {
  it("makes the filter for the shared matching rules", () => {
    expect(toGameFilter(filled(), "2026-09")).toEqual({
      seasonId: null,
      query: "poison counters",
      playerId: "p-priya",
      winnerId: "p-sam",
      winnerCommanderId: "card-krenko",
      commanderId: "card-atraxa",
      minTurn: 3,
      maxTurn: 9,
      minOneSidedness: 2,
      maxOneSidedness: 4,
    });
    expect(toGameFilter({ ...DEFAULT_HISTORY_CHOICES }, "2026-09").seasonId).toBe("2026-09");
  });

  it("builds the API query with omitted blank optionals", () => {
    expect(toGameHistoryQuery(filled(), "2026-09")).toEqual({
      season: null,
      q: "poison counters",
      playerId: "p-priya",
      winnerId: "p-sam",
      winnerCommanderId: "card-krenko",
      commanderId: "card-atraxa",
      minTurn: 3,
      maxTurn: 9,
      minOneSidedness: 2,
      maxOneSidedness: 4,
      sort: "wildest",
    });

    expect(toGameHistoryQuery({ ...DEFAULT_HISTORY_CHOICES, query: "   " }, "2026-05")).toEqual({
      season: "2026-05",
      q: undefined,
      playerId: undefined,
      winnerId: undefined,
      winnerCommanderId: undefined,
      commanderId: undefined,
      minTurn: undefined,
      maxTurn: undefined,
      minOneSidedness: undefined,
      maxOneSidedness: undefined,
      sort: "newest",
    });
  });
});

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

const HISTORY_PLAYERS = [SAM, ALEX];

function historyGame(index: number, playedOn: string, extra: Partial<GameRecord> = {}): GameRecord {
  return {
    id: `g-${index}`,
    playedOn,
    createdAt: `${playedOn}T20:00:00.000Z`,
    winnerId: "sam",
    table: [
      { playerId: "sam", commander: null, turnOneSolRing: false },
      { playerId: "alex", commander: null, turnOneSolRing: false },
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

  it("shows five at a time", () => {
    expect(HISTORY_PAGE_SIZE).toBe(5);
    expect(pageGames(games, HISTORY_PAGE_SIZE)).toHaveLength(5);
    expect(pageGames(games, 40)).toHaveLength(37);
    expect(pageGames(games, 0)).toHaveLength(0);
  });

  it("counts what the next press adds", () => {
    expect(moreGamesLabel(37 - 20)).toBe("Show 5 more");
    expect(moreGamesLabel(5)).toBe("Show 5 more");
    expect(moreGamesLabel(2)).toBe("Show 2 more");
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
  const detailed = historyGame(1, "2026-12-14", {
    howWon: "Poison counters",
    notes: "The last game of the night.",
    bracket: 4,
  });

  it("does not open for words the closed row already shows", () => {
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "sam")).toBe(false);
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "alex")).toBe(false);
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "turn 6")).toBe(false);
  });

  it("opens for words that live only in the detail", () => {
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "poison")).toBe(true);
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "last game")).toBe(true);
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "night")).toBe(true);
  });

  it("opens when one of several matched words is only in the detail", () => {
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "sam poison")).toBe(true);
  });

  it("no longer matches a flavor tag, old or marked", () => {
    const tagged = historyGame(2, "2026-12-15", { flavor: ["Turn 1 Sol Ring"] });
    const marked = historyGame(3, "2026-12-16", {
      table: [
        { playerId: "sam", commander: null, turnOneSolRing: true },
        { playerId: "alex", commander: null, turnOneSolRing: false },
      ],
    });

    expect(queryOpensDetail(tagged, HISTORY_PLAYERS, "sol ring")).toBe(false);
    expect(queryOpensDetail(marked, HISTORY_PLAYERS, "sol ring")).toBe(false);
  });

  it("does not open a game the search does not match, or an empty search", () => {
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "maya")).toBe(false);
    expect(queryOpensDetail(detailed, HISTORY_PLAYERS, "   ")).toBe(false);
  });
});
