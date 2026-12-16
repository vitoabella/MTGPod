import { describe, expect, it } from "vitest";

import type { TrophyDefinition } from "@shared/trophies";
import { TROPHIES, TROPHY_CATEGORY_LABELS } from "@shared/trophies";

import { awardCardFor } from "./program";
import {
  DEV_AWARD_EARNED_AT,
  DEV_PLAYER,
  DEV_PLAYERS,
  GALLERY_CATEGORIES,
  builtTrophyCount,
  clampGalleryTier,
  groupTrophies,
  playAllAwards,
  previewAward,
} from "./gallery";

const BUILT = TROPHIES.filter((trophy) => trophy.built);
const PLAYER_TROPHY = TROPHIES.find((trophy) => trophy.owner === "player")!;
const POD_TROPHY = TROPHIES.find((trophy) => trophy.owner === "pod")!;

function unbuilt(trophy: TrophyDefinition): TrophyDefinition {
  return {
    ...trophy,
    id: `${trophy.id}-not-built`,
    name: `${trophy.name} (not built)`,
    built: false,
  };
}

describe("grouping the trophies", () => {
  it("keeps every decided trophy exactly once", () => {
    const groups = groupTrophies();
    const ids = groups.flatMap((group) => group.trophies.map((trophy) => trophy.id));
    expect([...ids].sort()).toEqual([...TROPHIES.map((trophy) => trophy.id)].sort());
  });

  it("uses the list's category order and labels", () => {
    const groups = groupTrophies();
    const used = GALLERY_CATEGORIES.filter((category) =>
      TROPHIES.some((trophy) => trophy.category === category),
    );
    expect(groups.map((group) => group.category)).toEqual(used);
    for (const group of groups) {
      expect(group.label).toBe(TROPHY_CATEGORY_LABELS[group.category]);
      expect(group.trophies.every((trophy) => trophy.category === group.category)).toBe(true);
    }
  });

  it("leaves out a category with no trophy in the list", () => {
    const onlyStreaks = groupTrophies(
      TROPHIES.filter((trophy) => trophy.category === "streak"),
    );
    expect(onlyStreaks).toHaveLength(1);
    expect(onlyStreaks[0]?.category).toBe("streak");
  });

  it("keeps a trophy that is not built, so the gap is visible", () => {
    const groups = groupTrophies([unbuilt(POD_TROPHY)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.trophies[0]?.built).toBe(false);
  });
});

describe("choosing a step", () => {
  it("clamps to the trophy's steps", () => {
    expect(clampGalleryTier(-3, 3)).toBe(0);
    expect(clampGalleryTier(1.7, 3)).toBe(1);
    expect(clampGalleryTier(99, 3)).toBe(2);
    expect(clampGalleryTier(0, 0)).toBe(0);
    expect(clampGalleryTier(Number.NaN, 3)).toBe(0);
  });
});

describe("the preview award", () => {
  it("builds a playable event for every built trophy", () => {
    for (const trophy of BUILT) {
      const event = previewAward(trophy);
      expect(event.trophyId, trophy.id).toBe(trophy.id);
      expect(event.owner, trophy.id).toBe(trophy.owner);
      expect(event.tier, trophy.id).toBe(0);
      expect(event.points, trophy.id).toBe(trophy.tiers[0]?.points);
      expect(event.fromArchive, trophy.id).toBe(false);
      expect(event.gameId, trophy.id).toBe("dev-gallery-game");
      expect(event.earnedAt, trophy.id).toBe(DEV_AWARD_EARNED_AT);
      expect(Number.isNaN(Date.parse(event.earnedAt)), trophy.id).toBe(false);
    }
  });

  it("attributes a player trophy to the made-up player and a pod trophy to nobody", () => {
    const playerEvent = previewAward(PLAYER_TROPHY);
    expect(playerEvent.owner).toBe("player");
    expect(playerEvent.playerId).toBe(DEV_PLAYER.id);

    const podEvent = previewAward(POD_TROPHY);
    expect(podEvent.owner).toBe("pod");
    expect(podEvent.playerId).toBeNull();
  });

  it("resolves the made-up player's name on the award screen card", () => {
    const card = awardCardFor(previewAward(PLAYER_TROPHY), DEV_PLAYERS);
    expect(card.playerName).toBe("Test Pilot");
    expect(card.name).toBe(PLAYER_TROPHY.name);

    const podCard = awardCardFor(previewAward(POD_TROPHY), DEV_PLAYERS);
    expect(podCard.playerName).toBeNull();
  });

  it("uses the chosen step's own points", () => {
    const trophy = TROPHIES.find((candidate) => candidate.tiers.length > 1)!;
    const last = trophy.tiers.length - 1;
    const event = previewAward(trophy, last);
    expect(event.tier).toBe(last);
    expect(event.points).toBe(trophy.tiers[last]?.points);
  });

  it("clamps a step that does not exist", () => {
    const trophy = TROPHIES.find((candidate) => candidate.tiers.length > 1)!;
    expect(previewAward(trophy, 99).tier).toBe(trophy.tiers.length - 1);
    expect(previewAward(trophy, -1).tier).toBe(0);
  });

  it("is deterministic and gives every trophy and step its own id", () => {
    const ids = new Set<string>();
    for (const trophy of BUILT) {
      for (let tier = 0; tier < trophy.tiers.length; tier += 1) {
        const first = previewAward(trophy, tier);
        const second = previewAward(trophy, tier);
        expect(second).toEqual(first);
        expect(ids.has(first.id), first.id).toBe(false);
        ids.add(first.id);
      }
    }
    expect(ids.size).toBe(BUILT.reduce((count, trophy) => count + trophy.tiers.length, 0));
  });
});

describe("playing all awards", () => {
  it("takes the lowest step of every built trophy, in list order", () => {
    const events = playAllAwards();
    expect(events.map((event) => event.trophyId)).toEqual(BUILT.map((trophy) => trophy.id));
    expect(events.every((event) => event.tier === 0)).toBe(true);
    expect(events.map((event) => event.id)).toEqual(
      BUILT.map((trophy) => `dev-award:${trophy.id}:0`),
    );
  });

  it("leaves a trophy that is not built out of the show", () => {
    const built = BUILT[0]!;
    const events = playAllAwards([unbuilt(TROPHIES[0]!), built, unbuilt(TROPHIES[1]!)]);
    expect(events).toHaveLength(1);
    expect(events[0]?.trophyId).toBe(built.id);
  });

  it("starts an empty list when nothing is built", () => {
    expect(playAllAwards([])).toEqual([]);
    expect(playAllAwards([unbuilt(POD_TROPHY)])).toEqual([]);
  });

  it("counts the built trophies for the page's summary", () => {
    expect(builtTrophyCount()).toBe(BUILT.length);
    expect(builtTrophyCount([unbuilt(POD_TROPHY)])).toBe(0);
  });
});
