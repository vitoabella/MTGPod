import { describe, expect, it } from "vitest";

import {
  hasPlayerNameErrors,
  mapPlayerNameErrors,
  playerAccent,
  playerNameChanged,
  playerNameFromPlayer,
  playerNameRequest,
  validatePlayerName,
} from "./player-page-view";
import { DEFAULT_PLAYER_CARD, DEFAULT_POD_SKIN, LIMITS, type PlayerSummary } from "@shared/api";

const PRIYA: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander: null,
 decks: [],
  claimed: true,
  tagline: "Counters are a love language.",
  accent: "green",
  card: DEFAULT_PLAYER_CARD,
  progress: null,
};

const BLANK = { tagline: "", accent: null };

describe("the name form on My profile", () => {
  it("fills the form from the claimed name, with blanks for none", () => {
    expect(playerNameFromPlayer(PRIYA)).toEqual({ tagline: "Counters are a love language.", accent: "green" });
    expect(playerNameFromPlayer({ ...PRIYA, tagline: null, accent: null })).toEqual(BLANK);
  });

  it("keeps the line within the shared limit", () => {
    expect(validatePlayerName(BLANK)).toEqual({});
    expect(validatePlayerName({ ...BLANK, tagline: "a".repeat(LIMITS.playerTagline + 1) }).tagline).toBeDefined();
    expect(validatePlayerName({ ...BLANK, tagline: "a".repeat(LIMITS.playerTagline) })).toEqual({});
    expect(hasPlayerNameErrors({})).toBe(false);
    expect(hasPlayerNameErrors({ form: "No." })).toBe(true);
  });

  it("sends the trimmed line, or null for an empty one, and the accent", () => {
    expect(playerNameRequest({ ...BLANK, tagline: "  A line  ", accent: "blue" })).toEqual({
      tagline: "A line",
      accent: "blue",
    });
    expect(playerNameRequest({ ...BLANK, tagline: "  " })).toEqual({ tagline: null, accent: null });
  });

  it("knows when something changed, and ignores the spaces around the line", () => {
    const current = playerNameFromPlayer(PRIYA);
    expect(playerNameChanged(current, PRIYA)).toBe(false);
    expect(playerNameChanged({ ...current, tagline: `  ${current.tagline}  ` }, PRIYA)).toBe(false);
    expect(playerNameChanged({ ...current, tagline: "Other" }, PRIYA)).toBe(true);
    expect(playerNameChanged({ ...current, accent: null }, PRIYA)).toBe(true);
    expect(playerNameChanged({ ...current, accent: "green" }, { ...PRIYA, accent: null })).toBe(true);
  });

  it("puts the API's field messages in plain places, and any other message by the action", () => {
    expect(
      mapPlayerNameErrors({
        tagline: "Too long.",
        accent: "Choose an accent.",
        name: "Taken.",
        "table[0].playerId": "Not on the roster.",
      }),
    ).toEqual({ tagline: "Too long.", accent: "Choose an accent.", form: "Taken." });
  });
});

describe("the accent", () => {
  it("uses the player's accent, else the pod's", () => {
    expect(playerAccent(PRIYA, DEFAULT_POD_SKIN)).toBe("green");
    expect(playerAccent({ ...PRIYA, accent: null }, { accent: "blue", pattern: "grid" })).toBe("blue");
  });
});
