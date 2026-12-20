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
import type { StatsResponse } from "@shared/stats";

const POD: PodSummary = {
  name: "Thursday_Night#Pod",
  tagline: "Commander games, recorded by hand after play",
  isPrivate: false,
  seasonIds: ["2026-09", "2026-05"],
  skin: { accent: "gold", pattern: "grid" },
  banner: { scene: "void" },
  timeZone: "UTC",
  deletion: null,
};

/** A pod that keeps Amsterdam's clock. */
const AMSTERDAM: PodSummary = { ...POD, timeZone: "Europe/Amsterdam" };

function player(id: string, name: string): PlayerSummary {
  return { id, name, commander: null, decks: [], claimed: false, tagline: null, accent: null, card: null, progress: null };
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
      name: "Thursday_Night#Pod",
      tagline: "Commander games, recorded by hand after play",
      isPrivate: false,
      timeZone: "UTC",
    });
    expect(podDetailsFromPod({ ...POD, tagline: null }).tagline).toBe("");
    expect(podDetailsFromPod(AMSTERDAM).timeZone).toBe("Europe/Amsterdam");
    // An answer from before localities existed leaves the pod on GMT+00.
    expect(podDetailsFromPod({ ...POD, timeZone: "" }).timeZone).toBe("UTC");
    // A name an engine spells the older way fills the form with the clock it keeps.
    expect(podDetailsFromPod({ ...POD, timeZone: "Asia/Calcutta" }).timeZone).toBe("Asia/Kolkata");
  });

  it("trims the request, keeps a typed space as an underscore, and removes an emptied tagline", () => {
    expect(
      podDetailsRequest({ name: "  New Pod # Pod  ", tagline: "  A tagline  ", isPrivate: true, timeZone: "UTC" }),
    ).toEqual({ name: "New_Pod#Pod", tagline: "A tagline", isPrivate: true, timeZone: "UTC" });
    expect(
      podDetailsRequest({ name: "Pod#Pod", tagline: "   ", isPrivate: false, timeZone: "Europe/Amsterdam" }),
    ).toEqual({
      name: "Pod#Pod",
      tagline: null,
      isPrivate: false,
      timeZone: "Europe/Amsterdam",
    });
  });

  it("requires a name and an ID around the #, and keeps both halves in bounds", () => {
    const values = { name: "", tagline: "", isPrivate: false, timeZone: "UTC" };
    expect(validatePodDetails(values).name).toMatch(/Give the pod a name/);
    // A name without its ID, and an ID without its name, are each asked for by name.
    expect(validatePodDetails({ ...values, name: "Thursday_Night#Pod" }).name).toBeUndefined();
    expect(validatePodDetails({ ...values, name: "Thursday_Night_Pod" }).name).toMatch(/Enter a pod ID/);
    expect(validatePodDetails({ ...values, name: "#Pod" }).name).toMatch(/Enter a pod name/);
    expect(validatePodDetails({ ...values, name: "Vito's_Pod#Pod" }).name).toMatch(/letters, digits, hyphens and underscores in the pod name/);
    expect(validatePodDetails({ ...values, name: `Pod#the Best!` }).name).toMatch(/letters, digits, hyphens and underscores in the pod ID/);
    expect(validatePodDetails({ ...values, name: `${"a".repeat(61)}#Pod` }).name).toMatch(/Keep the pod name to 60/);
    expect(validatePodDetails({ ...values, name: `Pod#${"a".repeat(21)}` }).name).toMatch(/Keep the pod ID to 20/);
    expect(validatePodDetails({ ...values, name: "Pod#Pod", tagline: "a".repeat(121) }).tagline).toBeDefined();
    expect(validatePodDetails({ ...values, name: "Pod#Pod" })).toEqual({});
    expect(validatePodDetails({ ...values, name: " Thursday Night # Pod " })).toEqual({});
    expect(hasPodDetailsErrors({})).toBe(false);
    expect(hasPodDetailsErrors({ name: "..." })).toBe(true);
  });

  it("accepts a locality the list offers, and only that", () => {
    const values = { name: "Pod#Pod", tagline: "", isPrivate: false };
    expect(validatePodDetails({ ...values, timeZone: "UTC" })).toEqual({});
    expect(validatePodDetails({ ...values, timeZone: "Europe/Amsterdam" })).toEqual({});
    expect(validatePodDetails({ ...values, timeZone: "Mars/Olympus" }).timeZone).toMatch(
      /Choose a time zone from the list/,
    );
    expect(validatePodDetails({ ...values, timeZone: "+02:00" }).timeZone).toBeDefined();
  });

  it("knows when the form differs from the pod", () => {
    const current = podDetailsFromPod(POD);
    expect(podDetailsChanged(current, POD)).toBe(false);
    expect(podDetailsChanged({ ...current, name: "Other_Pod#Pod" }, POD)).toBe(true);
    // The same name typed with spaces is no change; a name that breaks a rule is no change either, as it cannot be saved.
    expect(podDetailsChanged({ ...current, name: " Thursday Night # Pod " }, POD)).toBe(false);
    expect(podDetailsChanged({ ...current, name: "Other" }, POD)).toBe(false);
    expect(
      podDetailsChanged({ ...current, tagline: `  ${current.tagline}  ` }, POD),
    ).toBe(false);
    expect(podDetailsChanged({ ...current, isPrivate: true }, POD)).toBe(true);
    expect(podDetailsChanged({ ...current, timeZone: "Europe/Amsterdam" }, POD)).toBe(true);
    expect(podDetailsChanged(podDetailsFromPod(AMSTERDAM), AMSTERDAM)).toBe(false);
    expect(podDetailsChanged({ ...podDetailsFromPod(AMSTERDAM), timeZone: "UTC" }, AMSTERDAM)).toBe(true);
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
      mapPodDetailsErrors({
        name: "Too long.",
        tagline: "Too long.",
        timeZone: "Choose a time zone from the list.",
        isPrivate: "Choose one.",
      }),
    ).toEqual({
      name: "Too long.",
      tagline: "Too long.",
      timeZone: "Choose a time zone from the list.",
      form: "Choose one.",
    });
  });

  it("puts player field messages beside the right inputs", () => {
    expect(mapPlayerSettingsErrors({ name: "Taken.", commanderCardId: "Unknown card." })).toEqual({
      name: "Taken.",
      commanderCardId: "Unknown card.",
    });
    expect(mapPlayerSettingsErrors({ body: "Send a name." }).form).toBe("Send a name.");
  });
});
