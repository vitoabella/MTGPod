import { describe, expect, it } from "vitest";

import type { GamePlayer, GameRecord, PlayerSummary } from "./api";
import { EMPTY_BANNER } from "./api";
import { NO_GAME_FILTER, filterGames, gameMatchesQuery, sortGames } from "./game-history";

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
const players = [alex, sam];

function game(
  id: string,
  playedOn: string,
  options: Partial<Pick<GameRecord, "turnCount" | "oneSidedness" | "flavor" | "howWon" | "createdAt">> & {
    /** The table, without the Sol Ring marks, which `solRing` adds. */
    table?: readonly { playerId: string; commander: GamePlayer["commander"] }[];
    /** The players who had a turn 1 Sol Ring. */
    solRing?: readonly string[];
  } = {},
): GameRecord {
  const table =
    options.table ??
    [
      { playerId: "alex", commander: null },
      { playerId: "sam", commander: { id: "krenko", name: "Krenko, Mob Boss", colorIdentity: [], manaCost: null, typeLine: null, imageUrl: null, scryfallUri: null, artist: null, setCode: null, setName: null } },
    ];
  return {
    id,
    playedOn,
    createdAt: options.createdAt ?? `2026-12-01T00:00:0${id.length % 10}.000Z`,
    winnerId: "alex",
    table: table.map((seat) => ({ ...seat, turnOneSolRing: options.solRing?.includes(seat.playerId) ?? false })),
    flavor: options.flavor ?? [],
    howWon: options.howWon ?? null,
    oneSidedness: options.oneSidedness ?? null,
    notes: null,
    turnCount: options.turnCount === undefined ? 10 : options.turnCount,
    bracket: null,
    awards: [],
  };
}

describe("gameMatchesQuery", () => {
  const g = game("g1", "2026-12-01", { howWon: "Krenko made a hundred goblins" });

  it("matches a player's name, ignoring case", () => {
    expect(gameMatchesQuery(g, players, "alex")).toBe(true);
    expect(gameMatchesQuery(g, players, "SAM")).toBe(true);
    expect(gameMatchesQuery(g, players, "priya")).toBe(false);
  });

  it("matches a commander's name and the story of the win", () => {
    expect(gameMatchesQuery(g, players, "mob boss")).toBe(true);
    expect(gameMatchesQuery(g, players, "hundred goblins")).toBe(true);
  });

  it("requires every word, in any order", () => {
    expect(gameMatchesQuery(g, players, "goblins krenko")).toBe(true);
    expect(gameMatchesQuery(g, players, "goblins priya")).toBe(false);
  });

  it("matches every game when the search text is empty", () => {
    expect(gameMatchesQuery(g, players, "   ")).toBe(true);
  });

  it("no longer matches the old flavor tags", () => {
    const tagged = game("tagged", "2026-12-05", { flavor: ["Turn 1 Sol Ring", "One-sided win"] });

    expect(gameMatchesQuery(tagged, players, "sol ring")).toBe(false);
    expect(gameMatchesQuery(tagged, players, "one-sided")).toBe(false);
  });
});

describe("filterGames", () => {
  const games = [
    game("a", "2026-12-01", { turnCount: 5, oneSidedness: 1, flavor: ["Turn 1 Sol Ring"] }),
    game("b", "2026-12-02", { turnCount: 20, oneSidedness: 5 }),
    game("c", "2026-12-03", { turnCount: null }),
    game("d", "2026-12-04", { table: [{ playerId: "sam", commander: null }, { playerId: "alex", commander: null }] }),
  ];

  it("changes nothing with the empty filter", () => {
    expect(filterGames(games, players, NO_GAME_FILTER)).toHaveLength(4);
  });

  it("keeps only the games of one player", () => {
    const onlyAlex = filterGames(games, players, { ...NO_GAME_FILTER, playerId: "alex" });
    expect(onlyAlex.map((g) => g.id)).toEqual(["a", "b", "c", "d"]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, playerId: "ghost" })).toEqual([]);
  });

  it("filters by turn count and leaves out games with no turn count", () => {
    expect(filterGames(games, players, { ...NO_GAME_FILTER, minTurn: 10 }).map((g) => g.id)).toEqual(["b", "d"]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, maxTurn: 10 }).map((g) => g.id)).toEqual(["a", "d"]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, minTurn: 5, maxTurn: 20 }).map((g) => g.id)).toEqual([
      "a",
      "b",
      "d",
    ]);
  });

  it("combines a search with a filter", () => {
    const found = filterGames(games, players, { ...NO_GAME_FILTER, query: "krenko", minTurn: 10 });
    expect(found.map((g) => g.id)).toEqual(["b"]);
  });
});

describe("sortGames", () => {
  const late = game("late", "2026-12-05", { turnCount: 8, oneSidedness: 2, createdAt: "2026-12-06T00:00:00.000Z" });
  const early = game("early", "2026-11-01", { turnCount: 22, oneSidedness: 5, createdAt: "2026-11-02T00:00:00.000Z" });
  const unscored = game("unscored", "2026-12-01", { turnCount: null, oneSidedness: null, createdAt: "2026-12-02T00:00:00.000Z" });
  const close = game("close", "2026-12-01", { turnCount: 12, oneSidedness: 1, createdAt: "2026-12-01T12:00:00.000Z" });
  const games = [unscored, close, late, early];

  const ids = (sort: Parameters<typeof sortGames>[1]) => sortGames(games, sort).map((g) => g.id);

  it("orders by day of play, latest or earliest first", () => {
    expect(ids("newest")).toEqual(["late", "unscored", "close", "early"]);
    expect(ids("oldest")).toEqual(["early", "close", "unscored", "late"]);
  });

  it("orders by turns and leaves games without a turn count last", () => {
    expect(ids("longest")).toEqual(["early", "close", "late", "unscored"]);
    expect(ids("fewest-turns")).toEqual(["late", "close", "early", "unscored"]);
  });

  it("orders by how one-sided the game was and leaves unscored games last", () => {
    expect(ids("closest")).toEqual(["close", "late", "early", "unscored"]);
    expect(ids("wildest")).toEqual(["early", "late", "close", "unscored"]);
  });
});
