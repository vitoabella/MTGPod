import { describe, expect, it } from "vitest";

import type {
  AccessResponse,
  AccountIdentity,
  ApiError,
  CommanderCard,
  CreatePodResponse,
  GameListResponse,
  MemberListResponse,
  MemberResponse,
  PlayerListResponse,
  PodTrophiesResponse,
  SaveGameResponse,
  SessionUser,
} from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import type { ScryfallClient } from "./scryfall";
import { createMemoryStore } from "./store-memory";
import type { GameInput, StoredPod, Store } from "./store";

/** Local noon on a fixed day, so seasons are predictable. */
const NOW = new Date(2027, 11, 16, 12, 0, 0);
const CURRENT_SEASON = "2027-09";

const USERS = {
  alice: { id: "user-alice", email: "alice@example.com", name: "Alice" },
  bob: { id: "user-bob", email: "bob@example.com", name: "Bob" },
  cara: { id: "user-cara", email: "cara@example.com", name: "Cara" },
} satisfies Record<string, SessionUser>;

const IDENTITIES: Record<string, AccountIdentity> = {
  "user-alice": { displayName: "Alice", hashtag: "the_Archivist", accountId: "Alice#the_Archivist" },
  "user-bob": { displayName: "Bob", hashtag: "goblin", accountId: "Bob#goblin" },
  "user-cara": { displayName: "Cara", hashtag: "99", accountId: "Cara#99" },
};

function fakeAccounts(): Accounts {
  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      if (!name) return null;
      return (USERS as Record<string, SessionUser>)[name] ?? null;
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(
        Object.values(USERS)
          .filter((user) => wanted.has(user.id))
          .map((user) => [user.id, user]),
      );
    },
    async userByEmail(email) {
      const wanted = email.trim().toLowerCase();
      return Object.values(USERS).find((user) => user.email.toLowerCase() === wanted) ?? null;
    },
    async userByAccountId(accountId) {
      const wanted = accountId.trim().toLowerCase();
      const user = Object.values(USERS).find(
        (entry) => IDENTITIES[entry.id]?.accountId.toLowerCase() === wanted,
      );
      return user ?? null;
    },
    async identities(ids) {
      const wanted = new Set(ids);
      const found = new Map<string, AccountIdentity>();
      for (const user of Object.values(USERS)) {
        const identity = IDENTITIES[user.id];
        if (identity && wanted.has(user.id)) found.set(user.id, identity);
      }
      return found;
    },
    async identity(userId) {
      return IDENTITIES[userId] ?? null;
    },
    async accountIdTaken(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return Object.values(IDENTITIES).some((entry) => entry.accountId.toLowerCase() === wanted);
    },
    async rename() {
      return { ok: false, taken: true };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return 0;
    },
  };
}

const scryfall: ScryfallClient = {
  async searchCommanders() {
    return [] as CommanderCard[];
  },
  async cardById() {
    return null;
  },
};

function setup() {
  const store = createMemoryStore({ now: () => NOW });
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    scryfall,
    accounts: fakeAccounts(),
    now: () => NOW,
  });
  return { app, store };
}

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;
const owner = (key: string) => ({ "x-owner-key": key });
const asUser = (name: keyof typeof USERS) => ({ "x-test-user": name });

function request(app: ReturnType<typeof createApp>, path: string, init: RequestInit = {}) {
  return app.request(path, init);
}

function post(
  app: ReturnType<typeof createApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return request(app, path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function patch(
  app: ReturnType<typeof createApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return request(app, path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function put(
  app: ReturnType<typeof createApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return request(app, path, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

/** A pod name no other pod of this file holds: the label's words, and a number as the hashtag name. */
let podCount = 0;
function uniquePodName(label: string): string {
  podCount += 1;
  return `${label.trim().replace(/\s+/g, "_")}#${podCount}`;
}

async function createPod(
  app: ReturnType<typeof createApp>,
  overrides: Record<string, unknown> = {},
): Promise<CreatePodResponse> {
  const response = await post(app, "/api/pods", {
    name: uniquePodName("Trophy Pod"),
    tagline: null,
    isPrivate: false,
    players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }, { name: "Cyd", commanderCardId: null }],
    ...overrides,
  });
  expect(response.status).toBe(201);
  return asJson<CreatePodResponse>(response);
}

async function roster(app: ReturnType<typeof createApp>, podName: string): Promise<PlayerListResponse> {
  const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

function gameBody(
  players: PlayerListResponse["players"],
  overrides: Record<string, unknown> = {},
) {
  return {
    playedOn: "2027-11-02",
    winnerId: players[0]?.id,
    table: players.map((player) => ({ playerId: player.id, commanderCardId: null })),
    howWon: null,
    oneSidedness: 3,
    notes: null,
    turnCount: 8,
    bracket: 3,
    ...overrides,
  };
}

async function saveGame(
  app: ReturnType<typeof createApp>,
  podName: string,
  token: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<SaveGameResponse> {
  const response = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, body, {
    ...owner(token),
    ...headers,
  });
  expect(response.status).toBe(201);
  return asJson<SaveGameResponse>(response);
}

async function trophies(app: ReturnType<typeof createApp>, podName: string): Promise<PodTrophiesResponse> {
  const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/trophies`);
  expect(response.status).toBe(200);
  return asJson<PodTrophiesResponse>(response);
}

function trophiesFor(state: PodTrophiesResponse, trophyId: string) {
  return state.awards.find((award) => award.trophyId === trophyId);
}

async function createStoredPod(
  store: Store,
  players: string[],
  name = "Stored Pod",
  isPrivate = false,
): Promise<{ pod: StoredPod; playerIds: string[] }> {
  const created = await store.createPod({
    name: uniquePodName(name),
    tagline: null,
    isPrivate,
    ownerKeyHash: "0".repeat(64),
    players: players.map((player) => ({ name: player, commanderCardId: null })),
  });
  return { pod: created.pod, playerIds: created.players.map((player) => player.id) };
}

function storedGameInput(playerIds: string[], winnerId: string): GameInput {
  return {
    playedOn: "2027-11-02",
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

describe("awarding on save and edit", () => {
  it("awards pod trophies first and player trophies after the first save", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;

    const saved = await saveGame(app, created.pod.name, created.ownerToken, gameBody(players));
    const ids = saved.awards.map((award) => award.trophyId);

    expect(ids[0]).toBe("rule-0");
    expect(ids).toContain("first-win");
    expect(saved.awards[0]).toMatchObject({
      trophyId: "rule-0",
      owner: "pod",
      playerId: null,
      tier: 0,
      points: 100,
      gameId: saved.game.id,
      fromArchive: false,
    });

    const firstWin = saved.awards.find((award) => award.trophyId === "first-win");
    expect(firstWin?.playerId).toBe(players[0]?.id);
    expect(firstWin?.points).toBe(100);

    expect(saved.game.awards.map((award) => award.trophyId)).toEqual(
      expect.arrayContaining(["rule-0", "first-win"]),
    );

    const state = await trophies(app, created.pod.name);
    // The answer carries no trophy definitions and no switches.
    expect(state).not.toHaveProperty("trophies");
    expect(state).not.toHaveProperty("disabled");
    // The winning game also makes the winner the archenemy of the whole table.
    expect(state.points).toEqual({ pod: 1000, players: { [players[0]?.id ?? ""]: 900 } });
    expect(trophiesFor(state, "rule-0")).toMatchObject({ tier: 0, points: 100, fromArchive: false });
    expect(trophiesFor(state, "first-win")?.playerId).toBe(players[0]?.id);

    // The next game's winner earns their own first win and archenemy.
    const second = await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players, { winnerId: players[1]?.id }),
    );
    expect(second.awards.map((award) => award.trophyId)).toEqual(["first-win", "archenemy"]);
    expect(second.awards[0]?.playerId).toBe(players[1]?.id);
  });

  it("awards a new step when the tenth game is saved, never twice", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;

    let tenth: SaveGameResponse | null = null;
    for (let index = 0; index < 10; index += 1) {
      const saved = await saveGame(app, created.pod.name, created.ownerToken, gameBody(players));
      if (index === 9) tenth = saved;
    }

    expect(tenth?.awards.map((award) => award.trophyId)).toContain("the-99");
    const step = tenth?.awards.find((award) => award.trophyId === "the-99");
    expect(step).toMatchObject({ tier: 0, points: 200, fromArchive: false });

    const state = await trophies(app, created.pod.name);
    expect(trophiesFor(state, "the-99")).toMatchObject({ tier: 0, points: 200 });
    // Rule 0, The 99 and Arch Nemesis (every pair has shared all ten games),
    // plus the winner's First Win, Grinder and Archenemy.
    expect(state.points.pod).toBeGreaterThan(600);
    expect(state.points.pod).toBe(
      600 + Object.values(state.points.players).reduce((sum, points) => sum + points, 0),
    );
  });

  it("awards a step after an edit, and the edit response carries the game's awards", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    const saved = await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players, { oneSidedness: 2 }),
    );
    expect(saved.awards.map((award) => award.trophyId)).not.toContain("down-to-the-wire");

    const edited = await patch(
      app,
      `${url}/${saved.game.id}`,
      gameBody(players, { oneSidedness: 1 }),
      owner(created.ownerToken),
    );
    expect(edited.status).toBe(200);
    const body = await asJson<SaveGameResponse>(edited);
    const award = body.awards.find((entry) => entry.trophyId === "down-to-the-wire");
    expect(award).toMatchObject({ tier: 0, points: 200, gameId: saved.game.id });
    expect(body.game.awards.map((entry) => entry.trophyId)).toContain("down-to-the-wire");

    // Editing it back keeps the badge but the points follow the games.
    const back = await patch(
      app,
      `${url}/${saved.game.id}`,
      gameBody(players, { oneSidedness: 2 }),
      owner(created.ownerToken),
    );
    expect(back.status).toBe(200);
    expect((await asJson<SaveGameResponse>(back)).awards).toEqual([]);

    const state = await trophies(app, created.pod.name);
    expect(trophiesFor(state, "down-to-the-wire")).toMatchObject({ tier: 0, points: 0 });
  });

  it("returns no awards for a replayed save but keeps them on the game", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const headers = { "x-idempotency-key": "trophy-replay-1" };

    const first = await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players),
      headers,
    );
    expect(first.awards.length).toBeGreaterThan(0);

    const replay: Response = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players),
      { ...owner(created.ownerToken), ...headers },
    );
    expect(replay.status).toBe(200);
    const body = await asJson<SaveGameResponse>(replay);
    expect(body.awards).toEqual([]);
    expect(body.game.id).toBe(first.game.id);
    expect(body.game.awards.map((award) => award.trophyId)).toContain("rule-0");
  });

  it("carries the steps each game completed in the game list", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const saved = await saveGame(app, created.pod.name, created.ownerToken, gameBody(players));

    const list = await asJson<GameListResponse>(
      await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/games`),
    );
    expect(list.games).toHaveLength(1);
    expect(list.games[0]?.id).toBe(saved.game.id);
    expect(list.games[0]?.awards.map((award) => award.trophyId)).toEqual(
      expect.arrayContaining(["rule-0", "first-win"]),
    );
  });
});

describe("points and the trophies answer", () => {
  it("awards every trophy its games earn, with no switches to turn one off", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;

    const saved = await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players, { howWon: "A story" }),
    );
    const ids = saved.awards.map((award) => award.trophyId);

    expect(ids).toEqual(expect.arrayContaining(["rule-0", "saga", "first-win"]));
  });

  it("no longer answers the trophy switches route", async () => {
    const { app } = setup();
    const created = await createPod(app);

    const response = await put(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/trophies/settings`,
      { disabled: ["rule-0"] },
      owner(created.ownerToken),
    );
    expect(response.status).toBe(404);
  });

  it("adds the pod's own trophies and the trophies its players earned here", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players, { howWon: "A story" }),
    );

    const state = await trophies(app, created.pod.name);
    const podOwn = state.awards
      .filter((award) => award.owner === "pod")
      .reduce((sum, award) => sum + award.points, 0);
    const playersTotal = Object.values(state.points.players).reduce((sum, points) => sum + points, 0);

    expect(podOwn).toBeGreaterThan(0);
    expect(playersTotal).toBeGreaterThan(0);
    expect(state.points.pod).toBe(podOwn + playersTotal);
    expect(state).not.toHaveProperty("trophies");
    expect(state).not.toHaveProperty("disabled");
  });

  it("drops the points when the only supporting game is deleted", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const saved = await saveGame(
      app,
      created.pod.name,
      created.ownerToken,
      gameBody(players, { howWon: "A story" }),
    );
    expect(trophiesFor(await trophies(app, created.pod.name), "saga")?.points).toBe(100);

    const removed = await request(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games/${saved.game.id}`,
      { method: "DELETE", headers: owner(created.ownerToken) },
    );
    expect(removed.status).toBe(204);

    const state = await trophies(app, created.pod.name);
    expect(trophiesFor(state, "saga")).toMatchObject({ tier: 0, points: 0 });
    expect(state.points).toEqual({ pod: 0, players: {} });
  });
});

describe("the archive", () => {
  it("awards what a pod's existing games earned and marks it from the archive", async () => {
    const { app, store } = setup();
    const { pod, playerIds } = await createStoredPod(store, ["Ana", "Ben", "Cyd"]);
    const games: string[] = [];
    for (let index = 0; index < 10; index += 1) {
      const saved = await store.createGame(
        pod.id,
        { ...storedGameInput(playerIds, playerIds[0] ?? ""), playedOn: `2027-11-${String(index + 1).padStart(2, "0")}` },
        null,
      );
      games.push(saved.game.id);
    }

    const state = await trophies(app, pod.name);
    const ruleZero = trophiesFor(state, "rule-0");
    const the99 = trophiesFor(state, "the-99");
    expect(ruleZero).toMatchObject({ tier: 0, fromArchive: true });
    expect(the99).toMatchObject({ tier: 0, fromArchive: true });

    const awards = await store.listAwards(pod.id);
    const mostGames = awards.find((award) => award.trophyId === "the-99");
    expect(mostGames?.gameId).toBe(games[9]);
    expect(mostGames?.fromArchive).toBe(true);
    expect(mostGames?.firstEarnedAt.getTime()).toBe(mostGames?.earnedAt.getTime());

    const started = await store.findPodByName(pod.name);
    expect(started?.trophiesStartedAt).not.toBeNull();
  });

  it("starts a new pod live, so its first save is not archived", async () => {
    const { app, store } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const saved = await saveGame(app, created.pod.name, created.ownerToken, gameBody(players));

    expect(saved.awards.every((award) => award.fromArchive === false)).toBe(true);
    const stored = await store.findPodByName(created.pod.name);
    expect(stored?.trophiesStartedAt).not.toBeNull();
  });

  it("also archives when the game list or the leaderboard is read", async () => {
    const { app, store } = setup();
    const listed = await createStoredPod(store, ["Ana", "Ben", "Cyd"], "List Pod");
    for (let index = 0; index < 5; index += 1) {
      await store.createGame(listed.pod.id, storedGameInput(listed.playerIds, listed.playerIds[0] ?? ""), null);
    }

    const games = await request(app, `/api/pods/${encodeURIComponent(listed.pod.name)}/games`);
    expect(games.status).toBe(200);
    expect((await store.findPodByName(listed.pod.name))?.trophiesStartedAt).not.toBeNull();

    const ranked = await createStoredPod(store, ["Ana", "Ben", "Cyd"], "Board Pod");
    for (let index = 0; index < 5; index += 1) {
      await store.createGame(ranked.pod.id, storedGameInput(ranked.playerIds, ranked.playerIds[0] ?? ""), null);
    }

    const board = await request(app, "/api/leaderboard");
    expect(board.status).toBe(200);
    expect((await store.findPodByName(ranked.pod.name))?.trophiesStartedAt).not.toBeNull();
  });
});

describe("the leaderboard", () => {
  type SeedAward = {
    trophyId: string;
    owner?: "pod" | "player";
    playerIndex?: number;
    tier?: number;
    earnedAt?: Date;
  };

  /** A pod with recorded games and exactly the awards a test asks for. */
  async function podWithGames(
    store: Store,
    games: number,
    awards: SeedAward[] = [],
    options: { name?: string; isPrivate?: boolean } = {},
  ): Promise<{ pod: StoredPod; playerIds: string[] }> {
    const { pod, playerIds } = await createStoredPod(
      store,
      ["Ana", "Ben", "Cyd"],
      options.name ?? "Board Pod",
      options.isPrivate ?? false,
    );
    for (let index = 0; index < games; index += 1) {
      await store.createGame(
        pod.id,
        {
          ...storedGameInput(playerIds, playerIds[0] ?? ""),
          playedOn: `2027-11-${String(index + 1).padStart(2, "0")}`,
        },
        null,
      );
    }
    await store.markTrophiesStarted(pod.id, NOW);

    for (const entry of awards) {
      const owner = entry.owner ?? "pod";
      const playerId = owner === "player" ? (playerIds[entry.playerIndex ?? 0] ?? null) : null;
      await store.awardStep({
        podId: pod.id,
        trophyId: entry.trophyId,
        owner,
        playerId,
        ownerKey: playerId ? `player:${playerId}` : "pod",
        tier: entry.tier ?? 0,
        gameId: null,
        earnedAt: entry.earnedAt ?? NOW,
        fromArchive: false,
      });
    }

    return { pod, playerIds };
  }

  it("lists pods with five games, ranks by their combined points and shares ranks on ties", async () => {
    const { app, store } = setup();
    const leader = await podWithGames(
      store,
      10,
      [
        { trophyId: "rule-0" },
        { trophyId: "the-99", tier: 0 },
        { trophyId: "first-win", owner: "player", playerIndex: 0 },
      ],
      { name: "Leader Pod" },
    );
    const tiedA = await podWithGames(store, 5, [{ trophyId: "rule-0" }], {
      name: "Tied A",
      isPrivate: true,
    });
    const tiedB = await podWithGames(store, 5, [{ trophyId: "rule-0" }], { name: "Tied B" });
    await podWithGames(store, 4, [{ trophyId: "rule-0" }], { name: "Too Few" });

    const response = await request(app, "/api/leaderboard");
    expect(response.status).toBe(200);
    const body = await asJson<{
      scope: string;
      seasonId: string | null;
      pods: {
        rank: number;
        pod: { name: string; isPrivate: boolean };
        points: number;
        games: number;
        players: number;
        trophies: number;
      }[];
    }>(response);

    expect(body.scope).toBe("all");
    expect(body.seasonId).toBeNull();
    expect(body.pods).toHaveLength(3);
    expect(body.pods[0]?.pod.name).toBe(leader.pod.name);
    expect(body.pods.map((entry) => entry.rank)).toEqual([1, 2, 2]);

    const firstTied = body.pods.find((entry) => entry.pod.name === tiedA.pod.name);
    const secondTied = body.pods.find((entry) => entry.pod.name === tiedB.pod.name);
    // Rule 0, The 99 and the player's First Win all count toward the pod.
    expect(body.pods[0]?.points).toBe(400);
    expect(firstTied?.points).toBe(100);
    expect(secondTied?.points).toBe(100);
    expect(body.pods[0]).toMatchObject({ games: 10, players: 3, trophies: 3 });
    expect(firstTied).toMatchObject({ games: 5, players: 3, trophies: 1 });
    expect(firstTied?.pod.isPrivate).toBe(true);
    // The stored pod keeps the whole name it was created with.
    expect(firstTied?.pod.name).toBe(tiedA.pod.name);
    expect(firstTied?.pod.name).toMatch(/^Tied_A#\d+$/);
    expect(secondTied?.pod.isPrivate).toBe(false);
    // No separate players' figure travels to the board any more.
    expect(body.pods[0]).not.toHaveProperty("playerPoints");
  });

  it("ranks by the combined points, so a player's trophies count for their pod", async () => {
    const { app, store } = setup();

    // A: one pod trophy and two player trophies, 1,000 points in all.
    const playerHeavy = await podWithGames(store, 10, [
      { trophyId: "rule-0" },
      { trophyId: "first-win", owner: "player", playerIndex: 0 },
      { trophyId: "archenemy", owner: "player", playerIndex: 0 },
    ]);

    // B: three of its own, 600 points in all.
    const podHeavy = await podWithGames(store, 10, [
      { trophyId: "rule-0" },
      { trophyId: "the-99", tier: 0 },
      { trophyId: "arch-nemesis", tier: 0 },
    ]);

    const body = await asJson<{
      pods: { rank: number; pod: { name: string }; points: number }[];
    }>(await request(app, "/api/leaderboard"));
    const playerEntry = body.pods.find((entry) => entry.pod.name === playerHeavy.pod.name);
    const podEntry = body.pods.find((entry) => entry.pod.name === podHeavy.pod.name);

    expect(playerEntry).toMatchObject({ rank: 1, points: 1000 });
    expect(podEntry).toMatchObject({ rank: 2, points: 600 });
  });

  it("counts only awards earned in the current season for scope=season", async () => {
    const { app, store } = setup();
    const { pod, playerIds } = await createStoredPod(store, ["Ana", "Ben", "Cyd"], "Season Pod");
    for (let index = 0; index < 5; index += 1) {
      await store.createGame(pod.id, storedGameInput(playerIds, playerIds[0] ?? ""), null);
    }
    await store.markTrophiesStarted(pod.id, NOW);

    // One old award and one from this season.
    await store.awardStep({
      podId: pod.id,
      trophyId: "rule-0",
      owner: "pod",
      playerId: null,
      ownerKey: "pod",
      tier: 0,
      gameId: null,
      earnedAt: new Date("2026-05-01T12:00:00Z"),
      fromArchive: true,
    });
    await store.awardStep({
      podId: pod.id,
      trophyId: "first-win",
      owner: "player",
      playerId: playerIds[0] ?? null,
      ownerKey: `player:${playerIds[0] ?? ""}`,
      tier: 0,
      gameId: null,
      earnedAt: new Date("2027-10-01T12:00:00Z"),
      fromArchive: false,
    });

    const all = await asJson<{
      pods: { pod: { name: string }; points: number; trophies: number }[];
      seasonId: string | null;
      scope: string;
    }>(await request(app, "/api/leaderboard"));
    const season = await asJson<{
      pods: { pod: { name: string }; points: number; trophies: number }[];
      seasonId: string | null;
      scope: string;
    }>(await request(app, "/api/leaderboard?scope=season"));

    const allEntry = all.pods.find((entry) => entry.pod.name === pod.name);
    const seasonEntry = season.pods.find((entry) => entry.pod.name === pod.name);
    // All time adds the old pod trophy and this season's player trophy.
    expect(allEntry).toMatchObject({ points: 200, trophies: 2 });
    expect(seasonEntry).toMatchObject({ points: 100, trophies: 1 });
    expect(season.seasonId).toBe(CURRENT_SEASON);
    expect(season.scope).toBe("season");
  });

  it("counts the season a board is asked for, so a past season has a board too", async () => {
    const { app, store } = setup();
    const { pod, playerIds } = await createStoredPod(store, ["Ana", "Ben", "Cyd"], "Old Season Pod");
    for (let index = 0; index < 5; index += 1) {
      await store.createGame(pod.id, storedGameInput(playerIds, playerIds[0] ?? ""), null);
    }
    await store.markTrophiesStarted(pod.id, NOW);

    // One trophy from Season 0, all of 2026, and one from this season.
    await store.awardStep({
      podId: pod.id,
      trophyId: "rule-0",
      owner: "pod",
      playerId: null,
      ownerKey: "pod",
      tier: 0,
      gameId: null,
      earnedAt: new Date("2026-06-01T12:00:00Z"),
      fromArchive: false,
    });
    await store.awardStep({
      podId: pod.id,
      trophyId: "first-win",
      owner: "player",
      playerId: playerIds[0] ?? null,
      ownerKey: `player:${playerIds[0] ?? ""}`,
      tier: 0,
      gameId: null,
      earnedAt: new Date("2027-10-01T12:00:00Z"),
      fromArchive: false,
    });

    type Board = {
      scope: string;
      seasonId: string | null;
      pods: { pod: { name: string }; points: number; trophies: number }[];
    };
    const old = await asJson<Board>(await request(app, "/api/leaderboard?scope=season&season=2026-01"));
    const current = await asJson<Board>(await request(app, "/api/leaderboard?scope=season"));

    expect(old).toMatchObject({ scope: "season", seasonId: "2026-01" });
    expect(old.pods.find((entry) => entry.pod.name === pod.name)).toMatchObject({ points: 100, trophies: 1 });
    expect(current.seasonId).toBe(CURRENT_SEASON);
    expect(current.pods.find((entry) => entry.pod.name === pod.name)).toMatchObject({ points: 100, trophies: 1 });

    const bad = await request(app, "/api/leaderboard?scope=season&season=2027-13");
    expect(bad.status).toBe(400);
    expect((await asJson<ApiError>(bad)).fields).toHaveProperty("season");
  });

  it("rejects an unknown scope", async () => {
    const { app } = setup();
    const response = await request(app, "/api/leaderboard?scope=week");
    expect(response.status).toBe(400);
    expect((await asJson<ApiError>(response)).fields).toHaveProperty("scope");
  });
});

describe("adding a member by email", () => {
  it("adds an account with the requested role and refuses duplicates", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const membersUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/members`;
    const key = owner(created.ownerToken);

    const added = await post(
      app,
      membersUrl,
      { email: "  BOB@example.com ", role: "recorder" },
      key,
    );
    expect(added.status).toBe(201);
    const body = await asJson<MemberResponse>(added);
    expect(body.member).toMatchObject({
      userId: USERS.bob.id,
      email: USERS.bob.email,
      name: USERS.bob.name,
      role: "recorder",
    });

    const list = await asJson<MemberListResponse>(
      await request(app, membersUrl, { headers: key }),
    );
    expect(list.members.map((member) => member.userId)).toContain(USERS.bob.id);

    const again = await post(
      app,
      membersUrl,
      { email: USERS.bob.email, role: "member" },
      key,
    );
    expect(again.status).toBe(409);
    expect((await asJson<ApiError>(again)).code).toBe("conflict");

    // A second owner can be added too.
    const secondOwner = await post(
      app,
      membersUrl,
      { email: USERS.cara.email, role: "owner" },
      key,
    );
    expect(secondOwner.status).toBe(201);
    expect((await asJson<MemberResponse>(secondOwner)).member.role).toBe("owner");

    const access = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/access`, {
      headers: asUser("bob"),
    });
    expect(await asJson<AccessResponse>(access)).toMatchObject({
      canRecord: true,
      role: "recorder",
    });
  });

  it("answers 404 with a field for an email no account uses", async () => {
    const { app } = setup();
    const created = await createPod(app);

    const response = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/members`,
      { email: "nobody@example.com", role: "member" },
      owner(created.ownerToken),
    );
    expect(response.status).toBe(404);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("not_found");
    expect(error.fields).toHaveProperty("email");
  });

  it("validates the body and needs an owner", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const membersUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/members`;

    for (const body of [{ email: "", role: "member" }, { email: USERS.bob.email, role: "king" }]) {
      const response = await post(app, membersUrl, body, owner(created.ownerToken));
      expect(response.status).toBe(400);
    }

    const anonymous = await post(app, membersUrl, { email: USERS.bob.email, role: "member" });
    expect(anonymous.status).toBe(401);

    const member = await post(
      app,
      membersUrl,
      { email: USERS.bob.email, role: "member" },
      owner(created.ownerToken),
    );
    expect(member.status).toBe(201);

    const notOwner = await post(
      app,
      membersUrl,
      { email: USERS.cara.email, role: "member" },
      asUser("bob"),
    );
    expect(notOwner.status).toBe(403);
    expect((await asJson<ApiError>(notOwner)).code).toBe("not_allowed");
  });
});
