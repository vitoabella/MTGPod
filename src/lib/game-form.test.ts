import { describe, expect, it } from "vitest";

import {
  addSeat,
  blankGameForm,
  formToSaveGame,
  gameToForm,
  hasErrors,
  mapApiFieldErrors,
  seatDeck,
  setSeatCommander,
  setSeatDeck,
  setSeatTurnOneSolRing,
  validateGameForm,
  withLastBracket,
  type GameFormValues,
} from "./game-form";
import type { CommanderCard, GameRecord, PlayerDeck, PlayerSummary } from "@shared/api";
import { LIMITS } from "@shared/api";

const atraxa: CommanderCard = {
  id: "atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{2}{W}{U}{B}{G}",
  typeLine: null,
  imageUrl: null,
  artUrl: null,
  scryfallUri: null,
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
  artUrl: null,
  scryfallUri: null,
  artist: null,
  setCode: "m13",
  setName: "Magic 2013",
};

/** Two builds of one commander, as a player who keeps a goaded Krenko and a plain one has. */
const krenkoGoad: PlayerDeck = { id: "deck-goad", nickname: "Krenko goad", commander: krenko };
const krenkoPlain: PlayerDeck = { id: "deck-plain", nickname: null, commander: krenko };
const atraxaDeck: PlayerDeck = { id: "deck-atraxa", nickname: "Atraxa", commander: atraxa };

const players: PlayerSummary[] = [
  {
    id: "priya",
    name: "Priya",
    commander: atraxa,
    decks: [atraxaDeck, krenkoGoad, krenkoPlain],
    claimed: true,
    tagline: null,
    accent: null,
    card: null,
    progress: null,
  },
  { id: "sam", name: "Sam", commander: krenko, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null },
  { id: "alex", name: "Alex", commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null },
];

function validForm(): GameFormValues {
  return {
    ...blankGameForm("2026-12-16"),
    seats: [
      { playerId: "priya", commander: atraxa, turnOneSolRing: false, deckId: null },
      { playerId: "sam", commander: krenko, turnOneSolRing: false, deckId: null },
    ],
    winnerId: "priya",
    turnCount: "7",
    oneSidedness: "3",
    bracket: "3",
  };
}

describe("seats", () => {
  it("defaults a new seat to the player's usual commander and no Sol Ring", () => {
    const seats = addSeat([], players[0]!);
    expect(seats).toEqual([{ playerId: "priya", commander: atraxa, turnOneSolRing: false, deckId: null }]);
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

  it("keeps the Sol Ring mark through seating, changing the commander and the other seats", () => {
    const seats = addSeat(addSeat([], players[0]!), players[1]!);
    const marked = setSeatTurnOneSolRing(seats, "priya", true);

    expect(marked[0]?.turnOneSolRing).toBe(true);
    expect(marked[1]?.turnOneSolRing).toBe(false);
    expect(setSeatCommander(marked, "priya", krenko)[0]?.turnOneSolRing).toBe(true);
    expect(setSeatCommander(marked, "priya", null)[0]?.turnOneSolRing).toBe(true);
    expect(addSeat(marked, players[0]!)[0]?.turnOneSolRing).toBe(true);
    expect(setSeatTurnOneSolRing(marked, "priya", false)[0]?.turnOneSolRing).toBe(false);
  });

  it("seats a player with one of their decks, and tells two decks of one commander apart", () => {
    const seated = addSeat([], players[0]!);
    const goad = setSeatDeck(seated, "priya", krenkoGoad);

    expect(goad[0]?.commander?.id).toBe("krenko");
    expect(seatDeck(goad[0]!, players[0]!)).toBe(krenkoGoad);
    // The same commander from the other deck is the other deck.
    expect(seatDeck(setSeatDeck(seated, "priya", krenkoPlain)[0]!, players[0]!)).toBe(krenkoPlain);

    // A commander chosen by hand, or a seat with no deck, names no deck.
    expect(seatDeck(setSeatCommander(goad, "priya", krenko)[0]!, players[0]!)).toBeNull();
    expect(seatDeck(seated[0]!, players[0]!)).toBeNull();
    // A deck the player no longer keeps names nothing.
    expect(seatDeck(goad[0]!, { ...players[0]!, decks: [atraxaDeck] })).toBeNull();
    // The other seats are left alone.
    expect(goad[1]).toBeUndefined();
    expect(setSeatDeck(addSeat(seated, players[1]!), "priya", krenkoGoad)[1]?.deckId).toBeNull();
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

  it("asks how one-sided the game was, and checks the score's range", () => {
    expect(validateGameForm({ ...validForm(), oneSidedness: "" }, today).oneSidedness).toMatch(/Pick how one-sided/);
    expect(validateGameForm({ ...validForm(), oneSidedness: "0" }, today).oneSidedness).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), oneSidedness: "6" }, today).oneSidedness).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), oneSidedness: "5" }, today).oneSidedness).toBeUndefined();
  });

  it("counts characters on the written fields", () => {
    const errors = validateGameForm(
      { ...validForm(), howWon: "x".repeat(LIMITS.howWon + 1), notes: "y".repeat(LIMITS.notes + 1) },
      today,
    );
    expect(errors.howWon).toBeDefined();
    expect(errors.notes).toBeDefined();
    expect(validateGameForm({ ...validForm(), howWon: "x".repeat(LIMITS.howWon) }, today).howWon).toBeUndefined();
  });

  it("requires a whole turn within the shared limits", () => {
    expect(validateGameForm({ ...validForm(), turnCount: "" }, today).turnCount).toMatch(/Enter the turn/);
    expect(validateGameForm({ ...validForm(), turnCount: "0" }, today).turnCount).toMatch(/1 to 99/);
    expect(validateGameForm({ ...validForm(), turnCount: "100" }, today).turnCount).toMatch(/1 to 99/);
    expect(validateGameForm({ ...validForm(), turnCount: "4.5" }, today).turnCount).toMatch(/whole turn/);
    expect(validateGameForm({ ...validForm(), turnCount: "99" }, today).turnCount).toBeUndefined();
  });

  it("asks for a bracket, and takes one from 1 to 5 in steps of a tenth", () => {
    expect(validateGameForm({ ...validForm(), bracket: "" }, today).bracket).toMatch(/Pick the bracket/);
    for (const bracket of ["1", "2.7", "3.5", "5.0"]) {
      expect(validateGameForm({ ...validForm(), bracket }, today).bracket, bracket).toBeUndefined();
    }
    expect(validateGameForm({ ...validForm(), bracket: "0.9" }, today).bracket).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), bracket: "5.1" }, today).bracket).toMatch(/1 to 5/);
    expect(validateGameForm({ ...validForm(), bracket: "3.55" }, today).bracket).toMatch(/steps of 0\.1/);
  });
});

describe("formToSaveGame", () => {
  it("trims text, maps commanders and drops empty optionals", () => {
    const body = formToSaveGame({
      ...validForm(),
      seats: [
        { playerId: "priya", commander: atraxa, turnOneSolRing: true, deckId: null },
        { playerId: "sam", commander: krenko, turnOneSolRing: false, deckId: "deck-plain" },
      ],
      howWon: "  Poison counters  ",
      notes: "   ",
      oneSidedness: "4",
    });

    expect(body).toEqual({
      playedOn: "2026-12-16",
      winnerId: "priya",
      // A game keeps the commander a seat played with, never the deck it was picked from.
      table: [
        { playerId: "priya", commanderCardId: "atraxa", turnOneSolRing: true },
        { playerId: "sam", commanderCardId: "krenko", turnOneSolRing: false },
      ],
      howWon: "Poison counters",
      oneSidedness: 4,
      notes: null,
      turnCount: 7,
      bracket: 3,
    });
  });

  it("sends nulls for blank optionals and cleared commanders", () => {
    const body = formToSaveGame({
      ...validForm(),
      seats: [
        { playerId: "priya", commander: null, turnOneSolRing: false, deckId: null },
        { playerId: "sam", commander: krenko, turnOneSolRing: false, deckId: null },
      ],
      howWon: "",
      notes: "",
    });
    expect(body.table[0]).toEqual({ playerId: "priya", commanderCardId: null, turnOneSolRing: false });
    expect(body.howWon).toBeNull();
    expect(body.notes).toBeNull();
  });

  it("sends the bracket as a number to one decimal", () => {
    expect(formToSaveGame({ ...validForm(), bracket: "4" }).bracket).toBe(4);
    expect(formToSaveGame({ ...validForm(), bracket: "2.7" }).bracket).toBe(2.7);
    expect(JSON.stringify(formToSaveGame({ ...validForm(), bracket: "2.7" }).bracket)).toBe("2.7");
  });
});

describe("withLastBracket", () => {
  it("starts a new game at the bracket the pod played at last", () => {
    const form = validForm();
    expect(withLastBracket(form, 3).bracket).toBe("3");
    expect(withLastBracket(form, 2.7).bracket).toBe("2.7");
    expect(withLastBracket(form, 2.7000000000000006).bracket).toBe("2.7");
    expect(formToSaveGame(withLastBracket(form, 2.7)).bracket).toBe(2.7);
  });

  it("leaves the form alone without a bracket to offer, or with one that is not a bracket", () => {
    const form = { ...validForm(), bracket: "" };
    for (const none of [null, 0, 5.5, 3.55, Number.NaN]) {
      expect(withLastBracket(form, none), String(none)).toBe(form);
    }
  });

  it("changes nothing but the bracket", () => {
    const form = { ...validForm(), bracket: "", howWon: "Poison" };
    expect(withLastBracket(form, 4)).toEqual({ ...form, bracket: "4" });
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
        { playerId: "priya", commander: atraxa, turnOneSolRing: false },
        { playerId: "sam", commander: krenko, turnOneSolRing: true },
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
        { playerId: "priya", commander: atraxa, turnOneSolRing: false, deckId: null },
        { playerId: "sam", commander: krenko, turnOneSolRing: true, deckId: null },
      ],
      winnerId: "sam",
      howWon: "Goblins",
      oneSidedness: "3",
      notes: "A long one.",
      turnCount: "3",
      bracket: "3",
    });
  });

  it("leaves the turn, the score and the bracket empty for a game saved before they were asked", () => {
    const record: GameRecord = {
      id: "g-old",
      playedOn: "2026-05-07",
      createdAt: "2026-05-07T20:00:00.000Z",
      winnerId: "sam",
      table: [
        { playerId: "priya", commander: atraxa, turnOneSolRing: false },
        { playerId: "sam", commander: krenko, turnOneSolRing: false },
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
    expect(gameToForm(record).oneSidedness).toBe("");
    expect(gameToForm(record).bracket).toBe("");
    // Such a game cannot be saved again until the three are filled in.
    const errors = validateGameForm(gameToForm(record), "2026-12-16");
    expect(errors.turnCount).toMatch(/Enter the turn/);
    expect(errors.oneSidedness).toMatch(/Pick how one-sided/);
    expect(errors.bracket).toMatch(/Pick the bracket/);
  });

  it("carries the bracket back so an edit does not wipe it, tenths included", () => {
    const form = gameToForm({
      id: "g-bracket",
      playedOn: "2026-12-09",
      createdAt: "2026-12-09T22:00:00.000Z",
      winnerId: "sam",
      table: [
        { playerId: "priya", commander: atraxa, turnOneSolRing: false },
        { playerId: "sam", commander: krenko, turnOneSolRing: false },
      ],
      flavor: [],
      howWon: null,
      oneSidedness: null,
      notes: null,
      turnCount: 6,
      bracket: 2.7,
      awards: [],
    });
    expect(form.bracket).toBe("2.7");
    expect(formToSaveGame(form).bracket).toBe(2.7);
  });

  it("carries the Sol Ring mark back through an edit", () => {
    const form = gameToForm({
      id: "g-mark",
      playedOn: "2026-12-09",
      createdAt: "2026-12-09T22:00:00.000Z",
      winnerId: "sam",
      table: [
        { playerId: "priya", commander: atraxa, turnOneSolRing: true },
        { playerId: "sam", commander: krenko, turnOneSolRing: false },
      ],
      flavor: [],
      howWon: null,
      oneSidedness: null,
      notes: null,
      turnCount: 6,
      bracket: null,
      awards: [],
    });

    expect(form.seats[0]?.turnOneSolRing).toBe(true);
    expect(formToSaveGame(form).table[0]?.turnOneSolRing).toBe(true);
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
    expect(mapApiFieldErrors({ "table[0].turnOneSolRing": "Use true or false." }).table).toBe("Use true or false.");
    expect(mapApiFieldErrors({ turnCount: "Pick a turn." }).turnCount).toBe("Pick a turn.");
    expect(mapApiFieldErrors({ bracket: "Use a number from 1 to 5 in steps of 0.1, or null." }).bracket).toBe(
      "Use a number from 1 to 5 in steps of 0.1, or null.",
    );
  });

  it("keeps the first message per input and ignores unknown paths", () => {
    const errors = mapApiFieldErrors({ table: "First.", "table[0].playerId": "Second.", mystery: "Nope." });
    expect(errors.table).toBe("First.");
    expect(Object.keys(errors)).toEqual(["table"]);
  });
});
