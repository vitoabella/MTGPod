import { describe, expect, it } from "vitest";

import {
  DEFAULT_HISTORY_CHOICES,
  hasHistoryChoices,
  readHistoryChoices,
  readSeasonParam,
  toGameFilter,
  toGameHistoryQuery,
  writeHistoryChoices,
  writeSeasonParam,
  type HistoryChoices,
} from "./game-history-view";
import { LIMITS } from "@shared/api";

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
