import { describe, expect, it } from "vitest";

import { buildPlayerPreview } from "./player-preview-data";
import type { PlayerSummary, PodTrophiesResponse, TrophyState } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";
import { BUILT_TROPHIES, trophyById } from "@shared/trophies";
import type { PlayerOverview } from "@shared/stats";

const PRIYA: PlayerSummary = {
  id: "priya",
  name: "Priya",
  commander: {
    id: "atraxa",
    name: "Atraxa, Praetors' Voice",
    colorIdentity: ["W", "U", "B", "G"],
    manaCost: null,
    typeLine: null,
    imageUrl: null,
    scryfallUri: null,
    artist: null,
    setCode: "c16",
    setName: "Commander 2016",
  },
  claimed: true,
  tagline: null,
  accent: null,
  banner: EMPTY_BANNER,
};

function trophy(overrides: Partial<TrophyState>): TrophyState {
  return {
    trophyId: "first-win",
    owner: "player",
    playerId: "priya",
    tier: 0,
    points: 100,
    earnedAt: "2026-12-14T22:00:00.000Z",
    fromArchive: false,
    ...overrides,
  };
}

function response(awards: TrophyState[]): PodTrophiesResponse {
  return {
    trophies: [...BUILT_TROPHIES],
    awards,
    disabled: [],
    points: { pod: 900, players: { priya: 300 } },
    rarity: { rankedPods: 0, podsByTrophy: {} },
  };
}

const OVERVIEW: PlayerOverview = {
  player: PRIYA,
  games: 12,
  wins: 5,
  rate: 5 / 12,
  seasons: [],
  commanders: [
    {
      commander: PRIYA.commander!,
      games: 8,
      wins: 4,
    },
    {
      commander: { ...PRIYA.commander!, id: "kess", name: "Kess, Dissident Mage" },
      games: 3,
      wins: 1,
    },
    {
      commander: { ...PRIYA.commander!, id: "zur", name: "Zur the Enchanter" },
      games: 1,
      wins: 0,
    },
    {
      commander: { ...PRIYA.commander!, id: "fourth", name: "Fourth Commander" },
      games: 1,
      wins: 0,
    },
  ],
  partners: [],
};

describe("player preview data", () => {
  it("takes only the top three commanders", () => {
    const preview = buildPlayerPreview(PRIYA, OVERVIEW, null);
    expect(preview.commanders.map((line) => line.commander.name)).toEqual([
      "Atraxa, Praetors' Voice",
      "Kess, Dissident Mage",
      "Zur the Enchanter",
    ]);
    expect(preview.games).toBe(12);
    expect(preview.wins).toBe(5);
    expect(preview.rate).toBeCloseTo(5 / 12);
  });

  it("shows only this player's points, never the pod's", () => {
    const preview = buildPlayerPreview(PRIYA, OVERVIEW, response([]));
    expect(preview.points).toBe(300);
    expect(preview.points).not.toBe(1200);
  });

  it("keeps up to three earned player trophies, most valuable first", () => {
    const preview = buildPlayerPreview(
      PRIYA,
      OVERVIEW,
      response([
        trophy({ trophyId: "first-win", points: 100 }),
        trophy({ trophyId: "grinder", tier: 1, points: 500 }),
        trophy({ trophyId: "archenemy", points: 800 }),
        trophy({ trophyId: "on-a-roll", points: 300 }),
        trophy({ trophyId: "rule-0", owner: "pod", playerId: null, points: 100 }),
        trophy({ trophyId: "the-general", playerId: "someone-else", points: 800 }),
      ]),
    );

    expect(preview.trophies).toHaveLength(3);
    expect(preview.trophies.map((line) => line.trophyId)).toEqual([
      "archenemy",
      "grinder",
      "on-a-roll",
    ]);
    expect(preview.trophies[1]?.tierLabel).toBe(trophyById("grinder")?.tiers[1]?.label);
  });

  it("keeps the player and claimed state as the page already knows them", () => {
    const preview = buildPlayerPreview(PRIYA, OVERVIEW, null);
    expect(preview.player).toBe(PRIYA);
    expect(preview.player.claimed).toBe(true);
  });
});
