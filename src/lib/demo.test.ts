import { describe, expect, it } from "vitest";

import {
  DEMO_GAMES,
  DEMO_PLAYERS,
  DEMO_POD,
  DEMO_TROPHY_DATA,
  DEMO_UNSEEN_GAME_ID,
  DEMO_UNSEEN_WINNER_ID,
} from "./demo";
import { seasonIdForDate } from "./season-view";
import { BUILT_TROPHIES, trophyById } from "@shared/trophies";
import { gameThatCompletedTier, supportedTier } from "@shared/trophy-rules";

const ROSTER = DEMO_PLAYERS.map((player) => ({ id: player.id }));

describe("demo pod", () => {
  it("lists its seasons newest first and labels them", () => {
    expect(DEMO_POD.seasonIds).toEqual([
      "2026-09",
      "2026-05",
      "2026-01",
      "2025-09",
      "2025-05",
      "2025-01",
    ]);
    expect(DEMO_POD.isPrivate).toBe(false);
  });

  it("gives one or two players a claimed name", () => {
    expect(DEMO_PLAYERS.filter((player) => player.claimed)).toHaveLength(2);
  });

  it("keeps the default look and dresses a couple of player pages", () => {
    expect(DEMO_POD.skin).toEqual({ accent: "gold", pattern: "grid" });
    const dressed = DEMO_PLAYERS.filter(
      (player) => player.tagline !== null && player.accent !== null && player.pinnedCommander !== null,
    );
    expect(dressed.map((player) => player.name)).toEqual(["Alex", "Priya"]);
  });

  it("gives every commander a set symbol to show beside its name", () => {
    for (const player of DEMO_PLAYERS) {
      expect(player.commander?.setCode, player.name).toBeTruthy();
      expect(player.commander?.setName, player.name).toBeTruthy();
    }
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

  it("keeps a long history across every one of its seasons", () => {
    expect(DEMO_GAMES).toHaveLength(37);
    const counts = new Map<string, number>();
    for (const game of DEMO_GAMES) {
      const seasonId = seasonIdForDate(game.playedOn);
      if (seasonId) counts.set(seasonId, (counts.get(seasonId) ?? 0) + 1);
    }
    expect([...counts.entries()].sort()).toEqual([
      ["2025-01", 1],
      ["2025-05", 1],
      ["2025-09", 3],
      ["2026-01", 1],
      ["2026-05", 9],
      ["2026-09", 22],
    ]);
  });

  it("shows exactly the trophy steps its games support", () => {
    for (const trophy of BUILT_TROPHIES) {
      const owners = trophy.owner === "pod" ? [null] : ROSTER.map((player) => player.id);
      for (const playerId of owners) {
        const supported = supportedTier(trophy.id, playerId, ROSTER, DEMO_GAMES);
        const state = DEMO_TROPHY_DATA.response.awards.find(
          (award) => award.trophyId === trophy.id && award.playerId === playerId,
        );

        if (supported < 0) {
          expect(state, `${trophy.id} ${playerId ?? "pod"} should stay locked`).toBeUndefined();
          continue;
        }

        expect(state, `${trophy.id} ${playerId ?? "pod"} should be earned`).toBeDefined();
        expect(state?.tier).toBe(supported);
        expect(state?.points).toBe(trophy.tiers[supported]?.points);
      }
    }
  });

  it("puts every shown badge on the game that completed its step", () => {
    const shown = DEMO_GAMES.flatMap((game) =>
      game.awards.map((award) => ({ gameId: game.id, award })),
    );
    expect(shown).toHaveLength(DEMO_TROPHY_DATA.response.awards.length);

    for (const { gameId, award } of shown) {
      expect(trophyById(award.trophyId), award.trophyId).toBeDefined();
      const completedBy = gameThatCompletedTier(
        award.trophyId,
        award.playerId,
        ROSTER,
        DEMO_GAMES,
        award.tier,
      );
      expect(completedBy, `${award.trophyId} badge`).toBe(gameId);
    }
  });

  it("keeps a few trophies visibly locked", () => {
    const earned = new Set(DEMO_TROPHY_DATA.response.awards.map((award) => award.trophyId));
    expect(earned.has("wubrg")).toBe(true);
    expect(earned.has("battlecruiser")).toBe(false);
    expect(earned.has("the-general")).toBe(false);
    expect(earned.has("winner")).toBe(false);
  });

  it("keeps the pod's points away from its players' points", () => {
    const response = DEMO_TROPHY_DATA.response;
    const podPoints = response.awards
      .filter((award) => award.owner === "pod")
      .reduce((sum, award) => sum + award.points, 0);
    const playerPoints: Record<string, number> = {};
    for (const award of response.awards) {
      if (award.owner === "player" && award.playerId) {
        playerPoints[award.playerId] = (playerPoints[award.playerId] ?? 0) + award.points;
      }
    }

    expect(response.points.pod).toBe(podPoints);
    expect(response.points.players).toEqual(playerPoints);
    expect("total" in response.points).toBe(false);
  });
});
