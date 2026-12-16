import { describe, expect, it } from "vitest";

import type { PlayerSummary, TrophyAwardEvent } from "@shared/api";
import { EMPTY_BANNER } from "@shared/api";
import { BUILT_TROPHIES, trophyById, type TrophyCategory } from "@shared/trophies";

import { BADGE_SPECS, badgeFor, badgeSpecFor, badgeStepCount } from "./badges";
import { JINGLES, jingleFor, jingleSeedFor, jingleSignature } from "./jingles";
import {
  awardAnnouncement,
  awardCardFor,
  buildAwardCards,
  formatPoints,
  readableTrophyId,
} from "./program";
import { SCENE_KINDS, sceneFor } from "./scenes";

const BUILT_IDS = BUILT_TROPHIES.map((trophy) => trophy.id);
const HEX = /^#[0-9a-f]{6}$/i;
const ALLOWED_LETTERS = new Set([".", "a", "p", "h", "q", "d", "w", "u", "b", "r", "g"]);
const CATEGORIES: TrophyCategory[] = [
  "milestone",
  "variety",
  "together",
  "moment",
  "streak",
  "domination",
  "mastery",
];

function player(id: string, name: string): PlayerSummary {
  return { id, name, commander: null, claimed: false, tagline: null, accent: null, banner: EMPTY_BANNER };
}

function award(overrides: Partial<TrophyAwardEvent> = {}): TrophyAwardEvent {
  return {
    id: "award-1",
    trophyId: "the-99",
    owner: "pod",
    playerId: null,
    tier: 0,
    points: 200,
    gameId: "game-1",
    earnedAt: "2026-12-16T10:00:00.000Z",
    fromArchive: false,
    ...overrides,
  };
}

describe("badges", () => {
  it("gives every built trophy its own art with a 12 by 12 motif", () => {
    for (const trophy of BUILT_TROPHIES) {
      const spec = badgeSpecFor(trophy.id);
      expect(spec.motif, trophy.id).toHaveLength(12);
      for (const row of spec.motif) {
        expect(row, trophy.id).toHaveLength(12);
        for (const letter of row) expect(ALLOWED_LETTERS.has(letter), `${trophy.id}: ${letter}`).toBe(true);
      }
      expect(spec.accents.length, trophy.id).toBeGreaterThan(0);
      for (const color of [spec.primary, spec.highlight, spec.secondary, spec.deep, ...spec.accents]) {
        expect(HEX.test(color), `${trophy.id}: ${color}`).toBe(true);
      }
    }
  });

  it("has an entry for every built trophy and no orphan entries", () => {
    expect(Object.keys(BADGE_SPECS).sort()).toEqual([...BUILT_IDS].sort());
  });

  it("draws each built trophy as a different 16 by 16 plate", () => {
    const seen = new Set<string>();
    for (const trophy of BUILT_TROPHIES) {
      const drawing = badgeFor(trophy.id, 0);
      expect(drawing.locked).toBe(false);
      for (const cell of drawing.cells) {
        expect(cell.x).toBeGreaterThanOrEqual(0);
        expect(cell.y).toBeGreaterThanOrEqual(0);
        expect(cell.x + cell.w).toBeLessThanOrEqual(16);
        expect(cell.y).toBeLessThanOrEqual(15);
        expect(HEX.test(cell.color)).toBe(true);
      }
      expect(drawing.cells.some((cell) => cell.y === 0)).toBe(true);
      const signature = JSON.stringify({ cells: drawing.cells, palette: drawing.palette });
      expect(seen.has(signature), trophy.id).toBe(false);
      seen.add(signature);
    }
    expect(seen.size).toBe(BUILT_TROPHIES.length);
  });

  it("changes the frame color with the step", () => {
    for (const trophy of BUILT_TROPHIES) {
      const steps = badgeStepCount(trophy.id);
      expect(steps).toBeGreaterThanOrEqual(1);
      if (trophy.tiers.length > 1) {
        expect(badgeFor(trophy.id, 0).palette.accent, trophy.id).not.toBe(
          badgeFor(trophy.id, 1).palette.accent,
        );
      }
      // A step past the last tier is clamped, not thrown.
      const highest = badgeFor(trophy.id, 99);
      expect(highest.step).toBe(steps - 1);
    }
  });

  it("draws a locked trophy as the same closed square for every trophy", () => {
    const first = badgeFor("elder-dragon", 2, true);
    const second = badgeFor("saga", 0, true);
    expect(first.locked).toBe(true);
    expect(JSON.stringify(first.cells)).toBe(JSON.stringify(second.cells));
    expect(first.step).toBe(0);
  });

  it("has a fallback star for an unknown trophy", () => {
    const drawing = badgeFor("not-a-trophy-yet", 0);
    expect(drawing.cells.length).toBeGreaterThan(0);
    expect(drawing.palette.accent).toMatch(HEX);
  });
});

describe("jingles", () => {
  it("has a seed for every built trophy and no orphan seeds", () => {
    expect(Object.keys(JINGLES).sort()).toEqual([...BUILT_IDS].sort());
  });

  it("never gives two trophies the same jingle", () => {
    const signatures = BUILT_TROPHIES.map((trophy) => jingleSignature(jingleSeedFor(trophy.id)));
    expect(new Set(signatures).size).toBe(BUILT_TROPHIES.length);
  });

  it("plays every built trophy as a short sequence of notes", () => {
    for (const trophy of BUILT_TROPHIES) {
      const jingle = jingleFor(trophy.id, 0);
      expect(jingle.notes.length, trophy.id).toBeGreaterThanOrEqual(3);
      expect(jingle.notes.length).toBeLessThanOrEqual(10);
      expect(jingle.tempo, trophy.id).toBeGreaterThan(0);
      expect(jingle.root, trophy.id).toBeGreaterThanOrEqual(40);
      expect(jingle.root, trophy.id).toBeLessThanOrEqual(90);
      for (const note of jingle.notes) {
        expect(note.beats, trophy.id).toBeGreaterThan(0);
        expect(Number.isFinite(note.step), trophy.id).toBe(true);
      }
    }
  });

  it("plays a higher step higher and longer", () => {
    const low = jingleFor("the-99", 0);
    const mid = jingleFor("the-99", 1);
    const high = jingleFor("the-99", 2);

    const totalBeats = (jingle: { notes: { beats: number }[] }) =>
      jingle.notes.reduce((sum, note) => sum + note.beats, 0);

    expect(mid.notes[0]!.step).toBeGreaterThan(low.notes[0]!.step);
    expect(high.notes[0]!.step).toBeGreaterThan(mid.notes[0]!.step);
    // The written final note is held longer, and from the second step a tag
    // note is added, so the whole jingle lasts longer.
    expect(high.notes[high.notes.length - 2]!.beats).toBeGreaterThan(
      low.notes[low.notes.length - 1]!.beats,
    );
    expect(totalBeats(high)).toBeGreaterThan(totalBeats(low));
    expect(high.notes.length).toBeGreaterThan(low.notes.length);
  });
});

describe("scenes", () => {
  it("maps every trophy category to a scene in the kit", () => {
    for (const trophy of BUILT_TROPHIES) {
      const scene = sceneFor(trophy.category, 0, trophy.tiers.length);
      expect(scene.category).toBe(trophy.category);
      expect(SCENE_KINDS).toContain(scene.kind);
      expect(scene.intensity).toBeGreaterThanOrEqual(1);
      expect(scene.intensity).toBeLessThanOrEqual(3);
      expect(scene.beats.length).toBeGreaterThan(0);
    }
    for (const category of CATEGORIES) {
      expect(SCENE_KINDS).toContain(sceneFor(category, 0, 1).kind);
    }
  });

  it("uses a different scene for every category", () => {
    const kinds = new Set(CATEGORIES.map((category) => sceneFor(category, 0, 1).kind));
    expect(kinds.size).toBe(CATEGORIES.length);
  });

  it("brightens a scene as the step rises", () => {
    for (const trophy of BUILT_TROPHIES) {
      let previous = 0;
      for (let tier = 0; tier < trophy.tiers.length; tier += 1) {
        const scene = sceneFor(trophy.category, tier, trophy.tiers.length);
        expect(scene.intensity, `${trophy.id} step ${tier}`).toBeGreaterThanOrEqual(previous);
        previous = scene.intensity;
      }
    }
    expect(sceneFor("milestone", 3, 4).intensity).toBeGreaterThan(sceneFor("milestone", 0, 4).intensity);
  });
});

describe("award cards", () => {
  it("keeps the order the API sent", () => {
    const cards = buildAwardCards([
      award({ id: "one", trophyId: "rule-0", points: 100 }),
      award({ id: "two", trophyId: "the-99", points: 200 }),
      award({ id: "three", trophyId: "wubrg", points: 500 }),
    ]);
    expect(cards.map((card) => card.id)).toEqual(["one", "two", "three"]);
    expect(cards.map((card) => card.name)).toEqual(["Rule 0", "The 99", "WUBRG"]);
  });

  it("names the player who earned a player trophy", () => {
    const players = [player("p1", "Alex"), player("p2", "Sam")];
    const card = awardCardFor(
      award({ trophyId: "first-win", owner: "player", playerId: "p1", points: 100 }),
      players,
    );
    expect(card.playerName).toBe("Alex");
    expect(card.categoryLabel).toBe("Milestones");
  });

  it("leaves the player off a pod trophy, and says so when the roster does not know them", () => {
    expect(awardCardFor(award({ trophyId: "rule-0" }), []).playerName).toBeNull();
    expect(
      awardCardFor(award({ trophyId: "grinder", owner: "player", playerId: "gone" }), []).playerName,
    ).toBe("A player");
  });

  it("clamps the step and reads its label", () => {
    const card = awardCardFor(award({ trophyId: "the-99", tier: 99, points: 2000 }));
    expect(card.tier).toBe(3);
    expect(card.tierCount).toBe(4);
    expect(card.tierLabel).toBe("500 games");
  });

  it("still plays a trophy the app does not know", () => {
    const card = awardCardFor(award({ trophyId: "mystery-box", points: 500 }));
    expect(card.name).toBe("Mystery Box");
    expect(card.tierCount).toBe(1);
    expect(card.badge.cells.length).toBeGreaterThan(0);
    expect(card.jingle.notes.length).toBeGreaterThan(0);
    expect(SCENE_KINDS).toContain(card.scene.kind);
  });

  it("carries the archive mark through", () => {
    expect(awardCardFor(award({ fromArchive: true })).fromArchive).toBe(true);
  });

  it("formats points in full, arcade style", () => {
    expect(formatPoints(100)).toBe("100");
    expect(formatPoints(1200)).toBe("1,200");
    expect(formatPoints(2000)).toBe("2,000");
  });

  it("turns an unknown id into readable words", () => {
    expect(readableTrophyId("turn-1-sol-ring")).toBe("Turn 1 Sol Ring");
    expect(readableTrophyId("")).toBe("Trophy");
  });

  it("announces the award with its name, step and points", () => {
    const card = awardCardFor(award({ trophyId: "the-99", tier: 1, points: 500 }));
    const line = awardAnnouncement(card, 1, 3);
    expect(line).toContain("Trophy 2 of 3");
    expect(line).toContain("The 99");
    expect(line).toContain("step 2 of 4");
    expect(line).toContain("500 points");
  });

  it("has a badge, jingle and scene for every trophy the app awards", () => {
    for (const trophy of BUILT_TROPHIES) {
      expect(trophyById(trophy.id)?.name).toBe(trophy.name);
      const card = awardCardFor(
        award({
          trophyId: trophy.id,
          owner: trophy.owner,
          playerId: trophy.owner === "player" ? "p1" : null,
        }),
        [player("p1", "Alex")],
      );
      expect(card.badge.cells.length, trophy.id).toBeGreaterThan(0);
      expect(card.jingle.notes.length, trophy.id).toBeGreaterThan(0);
      expect(SCENE_KINDS).toContain(card.scene.kind);
      expect(card.name).toBe(trophy.name);
    }
  });
});
