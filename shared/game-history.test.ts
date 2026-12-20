import { describe, expect, it } from "vitest";

import type { GamePlayer, GameRecord, PlayerSummary } from "./api";
import { NO_GAME_FILTER, filterGames, gameMatchesQuery, sortGames } from "./game-history";

const alex: PlayerSummary = { id: "alex", name: "Alex", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
const sam: PlayerSummary = { id: "sam", name: "Sam", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
const players = [alex, sam];

const krenko: GamePlayer["commander"] = { id: "krenko", name: "Krenko, Mob Boss", colorIdentity: [], manaCost: null, typeLine: null, imageUrl: null, artUrl: null, scryfallUri: null, artist: null, setCode: null, setName: null };
const atraxa: GamePlayer["commander"] = { ...krenko, id: "atraxa", name: "Atraxa, Praetors' Voice" };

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
      { playerId: "sam", commander: krenko },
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

  it("keeps only the games one player won", () => {
    expect(filterGames(games, players, { ...NO_GAME_FILTER, winnerId: "alex" })).toHaveLength(4);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, winnerId: "sam" })).toEqual([]);
  });

  it("filters by the commander that won and by a commander that was at the table", () => {
    // Alex won every game without a commander, while Krenko only sat at her table.
    expect(filterGames(games, players, { ...NO_GAME_FILTER, winnerCommanderId: "krenko" })).toEqual([]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, commanderId: "krenko" }).map((g) => g.id)).toEqual(["a", "b", "c"]);

    const krenkoWon = game("e", "2026-12-05", {
      table: [
        { playerId: "alex", commander: krenko },
        { playerId: "sam", commander: atraxa },
      ],
    });
    expect(filterGames([krenkoWon], players, { ...NO_GAME_FILTER, winnerCommanderId: "krenko" }).map((g) => g.id)).toEqual(["e"]);
    expect(filterGames([krenkoWon], players, { ...NO_GAME_FILTER, winnerCommanderId: "atraxa" })).toEqual([]);
    expect(filterGames([krenkoWon], players, { ...NO_GAME_FILTER, commanderId: "atraxa" }).map((g) => g.id)).toEqual(["e"]);
  });

  it("filters by one-sidedness and leaves out games with no score", () => {
    expect(filterGames(games, players, { ...NO_GAME_FILTER, minOneSidedness: 2 }).map((g) => g.id)).toEqual(["b"]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, maxOneSidedness: 2 }).map((g) => g.id)).toEqual(["a"]);
    expect(filterGames(games, players, { ...NO_GAME_FILTER, minOneSidedness: 1, maxOneSidedness: 5 }).map((g) => g.id)).toEqual([
      "a",
      "b",
    ]);

    // An old game with only the one-sided tag still counts as a blowout.
    const tagged = game("tagged", "2026-12-06", { oneSidedness: null, flavor: ["One-sided win"] });
    expect(filterGames([tagged], players, { ...NO_GAME_FILTER, minOneSidedness: 5 }).map((g) => g.id)).toEqual(["tagged"]);
    expect(filterGames([tagged], players, { ...NO_GAME_FILTER, maxOneSidedness: 4 })).toEqual([]);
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

  it("keeps the order of recording among games played on the same day", () => {
    // Three games of one night, recorded as they ended, and read back in a mixed order.
    const night = [
      game("zzz-first", "2026-12-15", { createdAt: "2026-12-15T21:00:00.000Z" }),
      game("aaa-second", "2026-12-15", { createdAt: "2026-12-15T22:00:00.000Z" }),
      game("mmm-third", "2026-12-15", { createdAt: "2026-12-15T23:00:00.000Z" }),
    ];
    const shuffled = [night[2]!, night[0]!, night[1]!];

    // The last game recorded comes first, whatever the ids say.
    expect(sortGames(shuffled, "newest").map((g) => g.id)).toEqual(["mmm-third", "aaa-second", "zzz-first"]);
    expect(sortGames(shuffled, "oldest").map((g) => g.id)).toEqual(["zzz-first", "aaa-second", "mmm-third"]);

    // A game recorded on a later day still stands above the whole night.
    const nextDay = game("aaa-next", "2026-12-16", { createdAt: "2026-12-16T01:00:00.000Z" });
    expect(sortGames([...shuffled, nextDay], "newest").map((g) => g.id)).toEqual([
      "aaa-next",
      "mmm-third",
      "aaa-second",
      "zzz-first",
    ]);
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
