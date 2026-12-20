import { describe, expect, it } from "vitest";

import type { CommanderCard, GameRecord, PlayerSummary } from "@shared/api";
import { computeCommanderLeaders } from "@shared/stats";

import { podiumWinners } from "./podium-view";

function card(id: string, name: string): CommanderCard {
  return {
    id,
    name,
    colorIdentity: [],
    manaCost: null,
    typeLine: "Legendary Creature",
    imageUrl: null,
    artUrl: null,
    scryfallUri: null,
    artist: null,
    setCode: null,
    setName: null,
  };
}

function player(id: string, name: string): PlayerSummary {
  return {
    id,
    name,
    commander: null,
 decks: [],
    claimed: false,
    tagline: null,
    accent: null,
    card: null,
    progress: null,
  };
}

const ATRAXA = card("cmd-atraxa", "Atraxa, Praetors' Voice");
const KRENKO = card("cmd-krenko", "Krenko, Mob Boss");

let gamesRecorded = 0;

function game(winnerId: string, commander: CommanderCard): GameRecord {
  gamesRecorded += 1;
  return {
    id: `game-${gamesRecorded}`,
    playedOn: "2026-11-02",
    createdAt: `2026-11-02T10:00:0${gamesRecorded}.000Z`,
    winnerId,
    table: [{ playerId: winnerId, commander, turnOneSolRing: false }],
    flavor: [],
    howWon: null,
    oneSidedness: null,
    notes: null,
    turnCount: 8,
    bracket: null,
    awards: [],
  };
}

const alex = player("p-alex", "Alex");
const sam = player("p-sam", "Sam");
const jordan = player("p-jordan", "Jordan");

describe("the players under a commander", () => {
  it("are everyone who won while piloting it, not one owner of the card", () => {
    const games = [
      game(alex.id, ATRAXA),
      game(sam.id, ATRAXA),
      game(jordan.id, ATRAXA),
      game(alex.id, KRENKO),
    ];
    const leaders = computeCommanderLeaders(games);
    const places = podiumWinners(leaders, [alex, sam, jordan]);

    expect(places[0]?.leader.commander.id).toBe(ATRAXA.id);
    expect(places[0]?.leader.wins).toBe(3);
    expect(places[0]?.winners.map((winner) => winner.name)).toEqual(["Alex", "Jordan", "Sam"]);

    // A second commander has its own winners; a pilot is not tied to one card.
    expect(places[1]?.leader.commander.id).toBe(KRENKO.id);
    expect(places[1]?.winners.map((winner) => winner.name)).toEqual(["Alex"]);
  });

  it("leaves out an id the roster no longer has", () => {
    const leaders = computeCommanderLeaders([game(alex.id, ATRAXA), game(jordan.id, ATRAXA)]);
    const places = podiumWinners(leaders, [alex, sam]);

    expect(places[0]?.winners.map((winner) => winner.id)).toEqual([alex.id]);
  });
});
