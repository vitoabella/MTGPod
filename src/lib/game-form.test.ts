import { describe, expect, it } from "vitest";

import {
  addSeat,
  blankGameForm,
  formToSaveGame,
  gameToForm,
  hasErrors,
  mapApiFieldErrors,
  orderedFlavorTags,
  setSeatCommander,
  validateGameForm,
  type GameFormValues,
} from "./game-form";
import type { CommanderCard, GameRecord, PlayerSummary } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";

const atraxa: CommanderCard = {
  id: "atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: null,
  imageUrl: null,
  artist: null,
  setCode: "c16",
  setName: "Commander 2016",
};

const krenko: CommanderCard = {
  id: "krenko",
  name: "Krenko, Mob Boss",
  colorIdentity: ["R"],
  manaCost: "{2}{R}{R}",
  typeLine: null,
  imageUrl: null,
  artist: null,
  setCode: "m13",
  setName: "Magic 2013",
};

const players: PlayerSummary[] = [
  { id: "priya", name: "Priya", commander: atraxa, claimed: true, tagline: null, accent: null, banner: EMPTY_BANNER },
  { id: "sam", name: "Sam", commander: krenko, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER },
  { id: "alex", name: "Alex", commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER },
];

function validForm(): GameFormValues {
  return {
    ...blankGameForm("2026-12-16"),
    seats: [
      { playerId: "priya", commander: atraxa },
      { playerId: "sam", commander: krenko },
    ],
    winnerId: "priya",
    turnCount: "7",
  };
}

describe("seats", () => {
  it("defaults a new seat to the player's usual commander", () => {
    const seats = addSeat([], players[0]!);
    expect(seats).toEqual([{ playerId: "priya", commander: atraxa }]);
  });

  it("does not seat a player twice", () => {
    const once = addSeat([], players[0]!);
    expect(addSeat(once, players[0]!)).toHaveLength(1);
  });

  it("changes and clears one seat's commander", () => {
    const seats = addSeat(addSeat([], players[0]!), players[1]!);
    expect(setSeatCommander(seats, "priya", krenko)[0]?.commander?.id).toBe("krenko");
    expect(setSeatCommander(seats, "priya", null)[0]?.commander).toBeNull();
    expect(setSeatCommander(seats, "priya", null)[1]?.commander?.id).toBe("krenko");
  });
});

describe("validateGameForm", () => {
  const today = "2026-12-16";

  it("accepts a table with a seated winner", () => {
    const errors = validateGameForm(validForm(), today);
    expect(errors).toEqual({});
    expect(hasErrors(errors)).toBe(false);
  });

  it("does not allow a game in the future", () => {
    const errors = validateGameForm({ ...validForm(), playedOn: "2026-12-17" }, today);
    expect(errors.playedOn).toMatch(/before it is played/);
  });

  it("requires a real date", () => {
    expect(validateGameForm({ ...validForm(), playedOn: "" }, today).playedOn).toMatch(/Pick the date/);
    expect(validateGameForm({ ...validForm(), playedOn: "2026-02-30" }, today).playedOn).toMatch(/does not exist/);
  });

  it("requires at least two players at the table", () => {
    const errors = validateGameForm({ ...validForm(), seats: [], winnerId: "" }, today);
    expect(errors.table).toMatch(/at least 2/);
    expect(errors.winnerId).toMatch(/Pick who won/);
  });

  it("keeps the winner at the table", () => {
    expect(validateGameForm({ ...validForm(), winnerId: "alex" }, today).winnerId).toMatch(/at the table/);
  });

  it("checks the one-sidedness range", () => {
    expect(validateGameForm({ ...validForm(), oneSidedness: "0" }, today).oneSidedness).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), oneSidedness: "6" }, today).oneSidedness).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), oneSidedness: "5" }, today).oneSidedness).toBeUndefined();
  });

  it("counts characters on the written fields", () => {
    const errors = validateGameForm(
      { ...validForm(), howWon: "x".repeat(121), notes: "y".repeat(501) },
      today,
    );
    expect(errors.howWon).toBeDefined();
    expect(errors.notes).toBeDefined();
  });

  it("requires a whole turn within the shared limits", () => {
    expect(validateGameForm({ ...validForm(), turnCount: "" }, today).turnCount).toMatch(/Enter the turn/);
    expect(validateGameForm({ ...validForm(), turnCount: "0" }, today).turnCount).toMatch(/1 to 99/);
    expect(validateGameForm({ ...validForm(), turnCount: "100" }, today).turnCount).toMatch(/1 to 99/);
    expect(validateGameForm({ ...validForm(), turnCount: "4.5" }, today).turnCount).toMatch(/whole turn/);
    expect(validateGameForm({ ...validForm(), turnCount: "99" }, today).turnCount).toBeUndefined();
  });
});

describe("formToSaveGame", () => {
  it("trims text, maps commanders and drops empty optionals", () => {
    const body = formToSaveGame({
      ...validForm(),
      howWon: "  Poison counters  ",
      notes: "   ",
      flavor: ["Turn 1 Sol Ring"],
      oneSidedness: "4",
    });

    expect(body).toEqual({
      playedOn: "2026-12-16",
      winnerId: "priya",
      table: [
        { playerId: "priya", commanderCardId: "atraxa" },
        { playerId: "sam", commanderCardId: "krenko" },
      ],
      flavor: ["Turn 1 Sol Ring"],
      howWon: "Poison counters",
      oneSidedness: 4,
      notes: null,
      turnCount: 7,
    });
  });

  it("sends nulls for blank optionals and cleared commanders", () => {
    const body = formToSaveGame({
      ...validForm(),
      seats: [
        { playerId: "priya", commander: null },
        { playerId: "sam", commander: krenko },
      ],
      oneSidedness: "",
    });
    expect(body.table[0]).toEqual({ playerId: "priya", commanderCardId: null });
    expect(body.oneSidedness).toBeNull();
    expect(body.howWon).toBeNull();
    expect(body.notes).toBeNull();
  });
});

describe("gameToForm", () => {
  it("fills the form from a saved game", () => {
    const record: GameRecord = {
      id: "g-1",
      playedOn: "2026-12-09",
      createdAt: "2026-12-09T22:00:00.000Z",
      winnerId: "sam",
      table: [
        { playerId: "priya", commander: atraxa },
        { playerId: "sam", commander: krenko },
      ],
      flavor: ["One-sided win"],
      howWon: "Goblins",
      oneSidedness: 3,
      notes: "A long one.",
      turnCount: 3,
      bracket: 3,
      awards: [],
    };

    expect(gameToForm(record)).toEqual({
      playedOn: "2026-12-09",
      seats: [
        { playerId: "priya", commander: atraxa },
        { playerId: "sam", commander: krenko },
      ],
      winnerId: "sam",
      flavor: ["One-sided win"],
      howWon: "Goblins",
      oneSidedness: "3",
      notes: "A long one.",
      turnCount: "3",
    });
  });

  it("leaves the turn empty for a game saved before turns were asked", () => {
    const record: GameRecord = {
      id: "g-old",
      playedOn: "2026-05-07",
      createdAt: "2026-05-07T20:00:00.000Z",
      winnerId: "sam",
      table: [
        { playerId: "priya", commander: atraxa },
        { playerId: "sam", commander: krenko },
      ],
      flavor: [],
      howWon: null,
      oneSidedness: null,
      notes: null,
      turnCount: null,
      bracket: null,
      awards: [],
    };

    expect(gameToForm(record).turnCount).toBe("");
  });
});

describe("mapApiFieldErrors", () => {
  it("puts each API path beside the right input", () => {
    const errors = mapApiFieldErrors({
      playedOn: "Too far ahead.",
      "table[1].commanderCardId": "Unknown card.",
      winnerId: "Not at the table.",
      notes: "Too long.",
    });

    expect(errors).toEqual({
      playedOn: "Too far ahead.",
      table: "Unknown card.",
      winnerId: "Not at the table.",
      notes: "Too long.",
    });
  });

  it("understands dotted paths as well as brackets", () => {
    expect(mapApiFieldErrors({ "table.0.playerId": "Not on the roster." }).table).toBe("Not on the roster.");
    expect(mapApiFieldErrors({ "flavor[0]": "Already used." }).flavor).toBe("Already used.");
    expect(mapApiFieldErrors({ turnCount: "Pick a turn." }).turnCount).toBe("Pick a turn.");
  });

  it("keeps the first message per input and ignores unknown paths", () => {
    const errors = mapApiFieldErrors({ table: "First.", "table[0].playerId": "Second.", mystery: "Nope." });
    expect(errors.table).toBe("First.");
    expect(Object.keys(errors)).toEqual(["table"]);
  });
});

describe("orderedFlavorTags", () => {
  it("follows the API's tag order", () => {
    expect(orderedFlavorTags(["One-sided win", "Turn 1 Sol Ring"])).toEqual([
      "Turn 1 Sol Ring",
      "One-sided win",
    ]);
  });
});
