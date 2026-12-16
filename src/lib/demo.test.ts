import { describe, expect, it } from "vitest";

import {
  DEMO_GAMES,
  DEMO_PLAYERS,
  DEMO_POD,
  DEMO_UNSEEN_GAME_ID,
  DEMO_UNSEEN_WINNER_ID,
} from "./demo";
import { seasonIdForDate } from "./season-view";
import { trophyById } from "@shared/trophies";

describe("demo pod", () => {
  it("lists its seasons newest first and labels them", () => {
    expect(DEMO_POD.seasonIds).toEqual(["2026-09", "2026-05"]);
    expect(DEMO_POD.isPrivate).toBe(false);
  });

  it("gives every player a unique id and a commander that matches their colors", () => {
    const ids = DEMO_PLAYERS.map((player) => player.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const player of DEMO_PLAYERS) {
      expect(player.commander, player.name).not.toBeNull();
      expect(player.commander?.colorIdentity.length).toBeGreaterThan(0);
    }
  });

  it("keeps every game inside one of the pod's seasons", () => {
    for (const game of DEMO_GAMES) {
      const seasonId = seasonIdForDate(game.playedOn);
      expect(seasonId, game.id).not.toBeNull();
      expect(DEMO_POD.seasonIds, game.id).toContain(seasonId);
    }
  });

  it("puts the winner at the table, with a commander", () => {
    for (const game of DEMO_GAMES) {
      const seat = game.table.find((entry) => entry.playerId === game.winnerId);
      expect(seat, game.id).toBeDefined();
      expect(seat?.commander, game.id).not.toBeNull();
    }
  });

  it("uses roster players at every table", () => {
    const ids = new Set(DEMO_PLAYERS.map((player) => player.id));
    for (const game of DEMO_GAMES) {
      for (const seat of game.table) {
        expect(ids, game.id).toContain(seat.playerId);
      }
      expect(game.table.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("gives every game a unique id and a recording time", () => {
    const ids = DEMO_GAMES.map((game) => game.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const game of DEMO_GAMES) {
      expect(Number.isNaN(Date.parse(game.createdAt)), game.id).toBe(false);
    }
  });

  it("keeps a turn on every new game and one older game without one", () => {
    const withTurn = DEMO_GAMES.filter((game) => game.turnCount !== null);
    const withoutTurn = DEMO_GAMES.filter((game) => game.turnCount === null);
    expect(withTurn.length).toBeGreaterThan(0);
    expect(withoutTurn).toHaveLength(1);
    for (const game of withTurn) {
      expect(Number.isInteger(game.turnCount), game.id).toBe(true);
    }
  });

  it("puts real trophies on a few demo games", () => {
    const awarded = DEMO_GAMES.filter((game) => game.awards.length > 0);
    expect(awarded.length).toBeGreaterThan(0);
    for (const game of awarded) {
      for (const award of game.awards) {
        expect(trophyById(award.trophyId), `${game.id} ${award.trophyId}`).toBeDefined();
      }
    }
  });

  it("keeps the held NEW mark on a real game, won by Priya", () => {
    const unseen = DEMO_GAMES.find((game) => game.id === DEMO_UNSEEN_GAME_ID);
    expect(unseen).toBeDefined();
    expect(unseen?.winnerId).toBe(DEMO_UNSEEN_WINNER_ID);
  });

  it("splits its games between both seasons", () => {
    const inFirst = DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === "2026-09");
    const inSecond = DEMO_GAMES.filter((game) => seasonIdForDate(game.playedOn) === "2026-05");
    expect(inFirst.length).toBe(18);
    expect(inSecond.length).toBe(9);
  });
});
