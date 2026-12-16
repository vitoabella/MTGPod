import { describe, expect, it } from "vitest";

import {
  canRemovePlayer,
  hasPodDetailsErrors,
  mapPlayerSettingsErrors,
  mapPodDetailsErrors,
  playedPlayerIds,
  playerRenameChanged,
  playerRenameError,
  podDetailsChanged,
  podDetailsFromPod,
  podDetailsRequest,
  validatePodDetails,
} from "./pod-settings";
import type { PlayerSummary, PodSummary } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";
import type { StatsResponse } from "@shared/stats";

const POD: PodSummary = {
  slug: "k7m2q9xtp4bn",
  name: "Thursday Night Pod",
  tagline: "Commander games, recorded by hand after play",
  isPrivate: false,
  seasonIds: ["2026-09", "2026-05"],
  skin: { accent: "gold", pattern: "grid" },
};

function player(id: string, name: string): PlayerSummary {
  return { id, name, commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
}

const PLAYERS = [player("a", "Alex"), player("b", "Sam"), player("c", "Priya")];

function stats(rows: { id: string; games: number }[]): StatsResponse {
  return {
    standings: rows.map((row, index) => ({
      rank: index + 1,
      player: player(row.id, row.id),
      wins: 0,
      games: row.games,
      rate: 0,
      score: 0,
    })),
    commanders: [],
    pairs: [],
    lastBracket: null,
  };
}

describe("pod details", () => {
  it("fills the form from the pod, with an empty tagline for none", () => {
    expect(podDetailsFromPod(POD)).toEqual({
      name: "Thursday Night Pod",
      tagline: "Commander games, recorded by hand after play",
      isPrivate: false,
    });
    expect(podDetailsFromPod({ ...POD, tagline: null }).tagline).toBe("");
  });

  it("trims the request and removes an emptied tagline", () => {
    expect(
      podDetailsRequest({ name: "  New Pod  ", tagline: "  A tagline  ", isPrivate: true }),
    ).toEqual({ name: "New Pod", tagline: "A tagline", isPrivate: true });
    expect(podDetailsRequest({ name: "Pod", tagline: "   ", isPrivate: false })).toEqual({
      name: "Pod",
      tagline: null,
      isPrivate: false,
    });
  });

  it("requires a name and keeps both lengths in bounds", () => {
    expect(validatePodDetails({ name: "", tagline: "", isPrivate: false }).name).toMatch(/Give the pod a name/);
    expect(validatePodDetails({ name: "a".repeat(61), tagline: "", isPrivate: false }).name).toBeDefined();
    expect(validatePodDetails({ name: "Pod", tagline: "a".repeat(121), isPrivate: false }).tagline).toBeDefined();
    expect(validatePodDetails({ name: "Pod", tagline: "", isPrivate: false })).toEqual({});
    expect(hasPodDetailsErrors({})).toBe(false);
    expect(hasPodDetailsErrors({ name: "..." })).toBe(true);
  });

  it("knows when the form differs from the pod", () => {
    const current = podDetailsFromPod(POD);
    expect(podDetailsChanged(current, POD)).toBe(false);
    expect(podDetailsChanged({ ...current, name: "Other" }, POD)).toBe(true);
    expect(
      podDetailsChanged({ ...current, tagline: `  ${current.tagline}  ` }, POD),
    ).toBe(false);
    expect(podDetailsChanged({ ...current, isPrivate: true }, POD)).toBe(true);
  });
});

describe("player rename", () => {
  it("requires a name, a length and a name not already on the roster", () => {
    expect(playerRenameError("", PLAYERS, "a")).toMatch(/Give the player a name/);
    expect(playerRenameError("a".repeat(41), PLAYERS, "a")).toBeDefined();
    expect(playerRenameError(" sam ", PLAYERS, "a")).toMatch(/already on the roster/);
    expect(playerRenameError("Sam", PLAYERS, "b")).toBeUndefined();
  });

  it("treats the player's own name as unchanged, not a conflict", () => {
    expect(playerRenameError(" Alex ", PLAYERS, "a")).toBeUndefined();
    expect(playerRenameChanged(" Alex ", PLAYERS[0]!)).toBe(false);
    expect(playerRenameChanged("Alexa", PLAYERS[0]!)).toBe(true);
  });
});

describe("played players", () => {
  it("collects everyone with a game in any season", () => {
    const played = playedPlayerIds([
      stats([{ id: "a", games: 3 }, { id: "b", games: 0 }, { id: "c", games: 1 }]),
      stats([{ id: "a", games: 0 }, { id: "b", games: 2 }]),
    ]);
    expect([...played].sort()).toEqual(["a", "b", "c"]);
  });

  it("offers removal only when the checks succeeded and the player has no games", () => {
    const played = new Set(["a"]);
    expect(canRemovePlayer("b", played, true)).toBe(true);
    expect(canRemovePlayer("a", played, true)).toBe(false);
    expect(canRemovePlayer("b", played, false)).toBe(false);
  });
});

describe("settings field errors", () => {
  it("puts pod field messages beside the right inputs", () => {
    expect(
      mapPodDetailsErrors({ name: "Too long.", tagline: "Too long.", isPrivate: "Choose one." }),
    ).toEqual({ name: "Too long.", tagline: "Too long.", form: "Choose one." });
  });

  it("puts player field messages beside the right inputs", () => {
    expect(mapPlayerSettingsErrors({ name: "Taken.", commanderCardId: "Unknown card." })).toEqual({
      name: "Taken.",
      commanderCardId: "Unknown card.",
    });
    expect(mapPlayerSettingsErrors({ body: "Send a name." }).form).toBe("Send a name.");
  });
});
