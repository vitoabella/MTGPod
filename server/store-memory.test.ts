import { describe, expect, it } from "vitest";

import { DEFAULT_PLAYER_CARD, type PlayerCard } from "../shared/api";
import { createMemoryStore } from "./store-memory";
import { PodNameConflictError, type GameInput } from "./store";

async function podWithRoster() {
  const store = createMemoryStore();
  const created = await store.createPod({
    name: "Tuesday_Pod#Test",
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

describe("the in-memory store's account cards", () => {
  it("keeps one card per account, whatever pods the account has a name in, and replaces it whole", async () => {
    const store = createMemoryStore();
    const at = new Date(2026, 11, 16, 12);
    const later = new Date(2026, 11, 16, 13);
    const first = await store.createPod({
      name: "Tuesday_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await store.createPod({
      name: "Other_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Ana", commanderCardId: null }],
    });
    const ben = first.players[1];
    if (!ben) throw new Error("missing Ben");
    await store.claimPlayer(first.pod.id, ben.id, "user-ben", at);
    await store.claimPlayer(second.pod.id, second.players[0]!.id, "user-ben", at);

    // An account that has saved nothing has no card of its own.
    expect(await store.findAccountCard("user-ben")).toBeNull();
    expect(await store.accountCards(["user-ben", "user-ana"])).toEqual(new Map());

    const card: PlayerCard = {
      ...DEFAULT_PLAYER_CARD,
      body: "broad",
      colors: ["W", "G"],
      flavor: "Home is the command zone.",
    };
    const saved = await store.setAccountCard("user-ben", card, at);
    expect(saved).toEqual({ userId: "user-ben", card, updatedAt: at });
    expect(await store.findAccountCard("user-ben")).toEqual(saved);
    expect(await store.accountCards(["user-ben", "user-ana"])).toEqual(new Map([["user-ben", card]]));

    // A new card replaces the old one, every part of it.
    expect(await store.setAccountCard("user-ben", { ...card, hair: "bun", flavor: null }, later)).toMatchObject({
      card: { ...card, hair: "bun", flavor: null },
      updatedAt: later,
    });
    expect(await store.accountCards(["user-ben", "user-ben"])).toEqual(
      new Map([["user-ben", { ...card, hair: "bun", flavor: null }]]),
    );
    expect(await store.accountCards([])).toEqual(new Map());
  });
});

describe("the in-memory store's account records and trophies", () => {
  it("adds each account's games, wins and trophies over every pod", async () => {
    const store = createMemoryStore();
    const at = new Date(2026, 11, 16, 12);
    const first = await store.createPod({
      name: "Tuesday_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await store.createPod({
      name: "Other_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Cyd", commanderCardId: null }],
    });
    const [firstAna, ben] = first.players;
    const [secondAna, cyd] = second.players;
    if (!firstAna || !ben || !secondAna || !cyd) throw new Error("missing players");
    // One account holds Ben in the first pod and Ana in the second.
    await store.claimPlayer(first.pod.id, ben.id, "user-ben", at);
    await store.claimPlayer(second.pod.id, secondAna.id, "user-ben", at);

    // Two games in the first pod, one of them won by Ben; one in the second, lost by its Ana.
    await store.createGame(first.pod.id, gameInput([firstAna.id, ben.id], ben.id, 0), null);
    await store.createGame(first.pod.id, gameInput([firstAna.id, ben.id], firstAna.id, 1), null);
    await store.createGame(second.pod.id, gameInput([secondAna.id, cyd.id], cyd.id, 0), null);

    // A trophy for each of the account's names, and one for the pod that is nobody's.
    for (const [podId, player] of [
      [first.pod.id, ben],
      [second.pod.id, secondAna],
    ] as const) {
      await store.awardStep({
        podId,
        trophyId: "first-win",
        owner: "player",
        playerId: player.id,
        ownerKey: `player:${player.id}`,
        tier: 0,
        gameId: null,
        earnedAt: at,
        fromArchive: false,
      });
    }
    await store.awardStep({
      podId: first.pod.id,
      trophyId: "rule-0",
      owner: "pod",
      playerId: null,
      ownerKey: "pod",
      tier: 0,
      gameId: null,
      earnedAt: at,
      fromArchive: false,
    });

    expect(await store.accountRecords(["user-ben", "user-nobody"])).toEqual(
      new Map([["user-ben", { games: 3, wins: 1, rate: 1 / 3 }]]),
    );
    expect(await store.accountTrophyCounts(["user-ben"])).toEqual(new Map([["user-ben", 2]]));
    expect(await store.accountRecords([])).toEqual(new Map());
    expect(await store.accountTrophyCounts([])).toEqual(new Map());
  });
});

describe("the in-memory store's pod banners", () => {
  it("starts every pod in Blind Eternities and changes the scene it is given", async () => {
    const { store, pod } = await podWithRoster();
    expect(pod.bannerScene).toBe("void");

    const changed = await store.updatePod(pod.id, { bannerScene: "city" });
    expect(changed).toMatchObject({ name: "Tuesday_Pod#Test", accent: "gold", pattern: "grid", bannerScene: "city" });

    // A change to something else leaves the scene alone.
    const renamed = await store.updatePod(pod.id, { name: "Wednesday_Pod#Test" });
    expect(renamed).toMatchObject({ name: "Wednesday_Pod#Test", bannerScene: "city" });

    const other = await store.createPod({
      name: "Other_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Cyd", commanderCardId: null }],
    });
    expect(other.pod.bannerScene).toBe("void");
    expect(await store.updatePod("missing-pod", { bannerScene: "city" })).toBeNull();
  });
});

describe("the in-memory store's pod localities", () => {
  it("starts every pod on GMT+00 and changes the locality it is given", async () => {
    const { store, pod } = await podWithRoster();
    expect(pod.timeZone).toBe("UTC");

    const changed = await store.updatePod(pod.id, { timeZone: "Europe/Amsterdam" });
    expect(changed).toMatchObject({ name: "Tuesday_Pod#Test", bannerScene: "void", timeZone: "Europe/Amsterdam" });

    // A change to something else leaves the locality alone.
    const renamed = await store.updatePod(pod.id, { name: "Wednesday_Pod#Test" });
    expect(renamed).toMatchObject({ name: "Wednesday_Pod#Test", timeZone: "Europe/Amsterdam" });

    const other = await store.createPod({
      name: "Other_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [{ name: "Cyd", commanderCardId: null }],
    });
    expect(other.pod.timeZone).toBe("UTC");
    expect(await store.updatePod("missing-pod", { timeZone: "Europe/Amsterdam" })).toBeNull();
  });
});

describe("the in-memory store's pod names", () => {
  it("finds a pod by its name in any casing, and finds nothing else", async () => {
    const { store } = await podWithRoster();
    expect((await store.findPodByName("Tuesday_Pod#Test"))?.id).toBe((await store.findPodByName("tuesday_pod#test"))?.id);
    expect((await store.findPodByName("TUESDAY_POD#TEST"))?.name).toBe("Tuesday_Pod#Test");
    expect(await store.findPodByName("Tuesday_Pod")).toBeNull();
    expect(await store.findPodByName("Wednesday_Pod#Test")).toBeNull();
  });

  it("refuses a second pod with the same name, ignoring case", async () => {
    const { store } = await podWithRoster();
    expect(await store.podNameTaken("Tuesday_Pod#Test")).toBe(true);
    expect(await store.podNameTaken("tuesday_pod#TEST")).toBe(true);
    expect(await store.podNameTaken("Wednesday_Pod#Test")).toBe(false);

    await expect(
      store.createPod({
        name: "tuesday_pod#test",
        tagline: null,
        isPrivate: false,
        ownerKeyHash: "hash",
        players: [],
      }),
    ).rejects.toBeInstanceOf(PodNameConflictError);
  });

  it("renames a pod to a free name and refuses one another pod holds", async () => {
    const { store, pod } = await podWithRoster();
    const other = await store.createPod({
      name: "Other_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "other-hash",
      players: [],
    });

    const renamed = await store.updatePod(pod.id, { name: "Wednesday_Pod#Test" });
    expect(renamed?.name).toBe("Wednesday_Pod#Test");
    expect(await store.findPodByName("Tuesday_Pod#Test")).toBeNull();
    expect((await store.findPodByName("Wednesday_Pod#Test"))?.id).toBe(pod.id);

    await expect(store.updatePod(pod.id, { name: "other_pod#test" })).rejects.toBeInstanceOf(PodNameConflictError);
    expect((await store.findPodByName("Wednesday_Pod#Test"))?.name).toBe("Wednesday_Pod#Test");
    expect((await store.findPodByName("Other_Pod#Test"))?.id).toBe(other.pod.id);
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
      name: "Ranked_Pod#Test",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash-ranked",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const few = await store.createPod({
      name: "Few_Games#Test",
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
