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
  it("changes only the fields it is given, and keeps each player apart", async () => {
    const { store, pod } = await podWithRoster();
    const ben = await store.addPlayer(pod.id, { name: "Ben", commanderCardId: null });

    const dressed = await store.updatePlayer(pod.id, ben.id, {
      tagline: "Here for the goblins",
      accent: "red",
    });
    expect(dressed).toMatchObject({ tagline: "Here for the goblins", accent: "red" });

    // A missing field changes nothing.
    const renamed = await store.updatePlayer(pod.id, ben.id, { name: "Benny" });
    expect(renamed).toMatchObject({ name: "Benny", tagline: "Here for the goblins", accent: "red" });

    const cleared = await store.updatePlayer(pod.id, ben.id, { tagline: null, accent: null });
    expect(cleared).toMatchObject({ tagline: null, accent: null });

    // Another player in the pod keeps their own details.
    const ana = (await store.listPlayers(pod.id)).find((player) => player.name === "Ana");
    expect(ana).toMatchObject({ tagline: null, accent: null });
  });

  it("refuses a player of another pod", async () => {
    const { store, pod } = await podWithRoster();
    const ben = await store.addPlayer(pod.id, { name: "Ben", commanderCardId: null });

    expect(await store.updatePlayer("another-pod", ben.id, { accent: "blue" })).toBeNull();
    expect((await store.findPlayer(pod.id, ben.id))?.accent).toBeNull();
  });
});

describe("the in-memory store's account characters", () => {
  it("keeps one character per account, whatever pods the account has a name in", async () => {
    const store = createMemoryStore();
    const at = new Date(2026, 11, 16, 12);
    const later = new Date(2026, 11, 16, 13);
    const first = await store.createPod({
      slug: "tuesday-pod",
      name: "Tuesday Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await store.createPod({
      slug: "other-pod",
      name: "Other Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Ana", commanderCardId: null }],
    });
    const ben = first.players[1];
    if (!ben) throw new Error("missing Ben");
    await store.claimPlayer(first.pod.id, ben.id, "user-ben", at);
    await store.claimPlayer(second.pod.id, second.players[0]!.id, "user-ben", at);

    // An account that has chosen nothing has no saved character.
    expect(await store.findAccountProfile("user-ben")).toBeNull();
    expect(await store.accountCharacters(["user-ben", "user-ana"])).toEqual(new Map());

    const saved = await store.setAccountCharacter("user-ben", "goblin", at);
    expect(saved).toEqual({ userId: "user-ben", character: "goblin", updatedAt: at });
    expect(await store.findAccountProfile("user-ben")).toEqual(saved);
    expect(await store.accountCharacters(["user-ben", "user-ana"])).toEqual(new Map([["user-ben", "goblin"]]));

    // A new choice replaces the old one.
    expect(await store.setAccountCharacter("user-ben", "elf", later)).toMatchObject({
      character: "elf",
      updatedAt: later,
    });
    expect(await store.accountCharacters(["user-ben", "user-ben"])).toEqual(new Map([["user-ben", "elf"]]));

    // Null removes the choice, so the shadow stands in again.
    expect(await store.setAccountCharacter("user-ben", null, later)).toBeNull();
    expect(await store.findAccountProfile("user-ben")).toBeNull();
    expect((await store.accountCharacters(["user-ben"])).size).toBe(0);
    expect(await store.accountCharacters([])).toEqual(new Map());
  });
});

describe("the in-memory store's pod banners", () => {
  it("starts every pod in Blind Eternities and changes the scene it is given", async () => {
    const { store, pod } = await podWithRoster();
    expect(pod.bannerScene).toBe("void");

    const changed = await store.updatePod(pod.id, { bannerScene: "city" });
    expect(changed).toMatchObject({ name: "Tuesday Pod", accent: "gold", pattern: "grid", bannerScene: "city" });

    // A change to something else leaves the scene alone.
    const renamed = await store.updatePod(pod.id, { name: "Wednesday Pod" });
    expect(renamed).toMatchObject({ name: "Wednesday Pod", bannerScene: "city" });

    const other = await store.createPod({
      slug: "other-pod",
      name: "Other Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Cyd", commanderCardId: null }],
    });
    expect(other.pod.bannerScene).toBe("void");
    expect(await store.updatePod("missing-pod", { bannerScene: "city" })).toBeNull();
  });
});

/** A game with the two-player table the rarity count needs. */
function gameInput(playerIds: string[], winnerId: string, index: number): GameInput {
  return {
    playedOn: `2026-11-${String(index + 1).padStart(2, "0")}`,
    winnerId,
    howWon: null,
    notes: null,
    oneSidedness: null,
    turnCount: 8,
    bracket: null,
    table: playerIds.map((playerId, position) => ({
      playerId,
      commanderCardId: null,
      turnOneSolRing: false,
      position,
    })),
  };
}

describe("the in-memory store's trophy rarity", () => {
  it("counts how many ranked pods hold each trophy", async () => {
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
  });
});
