import { describe, expect, it } from "vitest";

import { createMemoryStore } from "./store-memory";
import type { GameInput } from "./store";

async function podWithRoster() {
  const store = createMemoryStore();
  const created = await store.createPod({
    slug: "tuesday-pod",
    name: "Tuesday Pod",
    tagline: null,
    isPrivate: false,
    ownerKeyHash: "hash",
    players: [{ name: "Ana", commanderCardId: null }],
  });
  return { store, pod: created.pod, players: created.players };
}

describe("the in-memory store's players", () => {
  it("starts every new player with an empty banner", async () => {
    const { store, pod, players } = await podWithRoster();

    expect(players[0]).toMatchObject({
      bannerScene: null,
      bannerCharacter: null,
      showcaseCommanderCardIds: [],
    });

    const added = await store.addPlayer(pod.id, { name: "Ben", commanderCardId: null });
    expect(added).toMatchObject({
      bannerScene: null,
      bannerCharacter: null,
      showcaseCommanderCardIds: [],
    });
  });

  it("changes only the banner fields it is given", async () => {
    const { store, pod } = await podWithRoster();
    const ben = await store.addPlayer(pod.id, { name: "Ben", commanderCardId: null });

    const dressed = await store.updatePlayer(pod.id, ben.id, {
      bannerScene: "forest",
      bannerCharacter: "elf",
      showcaseCommanderCardIds: ["card-a", "card-b"],
    });
    expect(dressed).toMatchObject({
      bannerScene: "forest",
      bannerCharacter: "elf",
      showcaseCommanderCardIds: ["card-a", "card-b"],
    });

    // A missing field changes nothing.
    const tagged = await store.updatePlayer(pod.id, ben.id, { tagline: "Still here" });
    expect(tagged).toMatchObject({
      tagline: "Still here",
      bannerScene: "forest",
      bannerCharacter: "elf",
      showcaseCommanderCardIds: ["card-a", "card-b"],
    });

    const cleared = await store.updatePlayer(pod.id, ben.id, {
      bannerScene: null,
      bannerCharacter: null,
      showcaseCommanderCardIds: [],
    });
    expect(cleared).toMatchObject({
      bannerScene: null,
      bannerCharacter: null,
      showcaseCommanderCardIds: [],
    });
  });

  it("keeps each player's banner apart and refuses a player of another pod", async () => {
    const { store, pod } = await podWithRoster();
    const other = await store.createPod({
      slug: "other-pod",
      name: "Other Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Cyd", commanderCardId: null }],
    });
    const ben = await store.addPlayer(pod.id, { name: "Ben", commanderCardId: null });

    await store.updatePlayer(pod.id, ben.id, { showcaseCommanderCardIds: ["card-a"] });
    const roster = await store.listPlayers(pod.id);
    expect(roster.map((player) => player.showcaseCommanderCardIds)).toEqual([[], ["card-a"]]);
    expect((await store.listPlayers(other.pod.id))[0]?.showcaseCommanderCardIds).toEqual([]);

    expect(await store.updatePlayer(other.pod.id, ben.id, { bannerScene: "city" })).toBeNull();
    expect((await store.findPlayer(pod.id, ben.id))?.bannerScene).toBeNull();
  });
});

/** A game with the two-player table the rarity count needs. */
function gameInput(playerIds: string[], winnerId: string, index: number): GameInput {
  return {
    playedOn: `2026-11-${String(index + 1).padStart(2, "0")}`,
    winnerId,
    flavor: [],
    howWon: null,
    notes: null,
    oneSidedness: null,
    turnCount: 8,
    bracket: null,
    table: playerIds.map((playerId, position) => ({ playerId, commanderCardId: null, position })),
  };
}

describe("the in-memory store's trophy rarity", () => {
  it("counts how many ranked pods hold each trophy and leaves out switched-off ones", async () => {
    const store = createMemoryStore();
    const ranked = await store.createPod({
      slug: "ranked-pod",
      name: "Ranked Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash-ranked",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const few = await store.createPod({
      slug: "few-games",
      name: "Few Games",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash-few",
      players: [{ name: "Cyd", commanderCardId: null }, { name: "Dee", commanderCardId: null }],
    });

    const rankedIds = ranked.players.map((player) => player.id);
    for (let index = 0; index < 5; index += 1) {
      await store.createGame(ranked.pod.id, gameInput(rankedIds, rankedIds[0] ?? "", index), null);
    }
    const fewIds = few.players.map((player) => player.id);
    await store.createGame(few.pod.id, gameInput(fewIds, fewIds[0] ?? "", 0), null);

    for (const podId of [ranked.pod.id, few.pod.id]) {
      await store.awardStep({
        podId,
        trophyId: "rule-0",
        owner: "pod",
        playerId: null,
        ownerKey: "pod",
        tier: 0,
        gameId: null,
        earnedAt: new Date(2026, 11, 16),
        fromArchive: false,
      });
    }

    const rarity = await store.countPodsHoldingTrophies(5);
    expect(rarity.rankedPods).toBe(1);
    expect(rarity.podsByTrophy["rule-0"]).toBe(1);
    expect(rarity.podsByTrophy["elder-dragon"]).toBe(0);
    // Every awarded trophy is present, so a screen never has to guess.
    expect(rarity.podsByTrophy["brewer"]).toBe(0);

    await store.setDisabledTrophies(ranked.pod.id, ["rule-0"]);
    expect((await store.countPodsHoldingTrophies(5)).podsByTrophy["rule-0"]).toBe(0);
  });
});
