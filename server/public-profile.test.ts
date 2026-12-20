import { describe, expect, it } from "vitest";

import type {
  AccountIdentity,
  AccountSettings,
  ApiError,
  CreatePodResponse,
  MySettingsResponse,
  PlayerCard,
  PlayerListResponse,
  PodTrophiesResponse,
  PublicProfileResponse,
  SessionUser,
  UpdateMySettingsResponse,
} from "../shared/api";
import { DEFAULT_ACCOUNT_SETTINGS, DEFAULT_PLAYER_CARD } from "../shared/api";
import { levelFor, pointsToNextLevel, titleFor } from "../shared/level";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { createMemoryStore } from "./store-memory";

/** Local noon on a fixed day, so the current season is predictable. */
const NOW = new Date(2026, 11, 16, 12, 0, 0);

const USERS = {
  alice: { id: "user-alice", email: "alice@example.com", name: "Alice" },
  bob: { id: "user-bob", email: "bob@example.com", name: "Bob" },
  dave: { id: "user-dave", email: "dave@example.com", name: "A/B" },
} satisfies Record<string, SessionUser>;

const HASHTAGS: Record<string, string> = {
  alice: "the_Archivist",
  bob: "goblin",
  "a/b": "slash",
};

const asUser = (name: keyof typeof USERS) => ({ "x-test-user": name });
const owner = (key: string) => ({ "x-owner-key": key });

/** Reads a test-only header, so the test never touches Better Auth or a database. */
function fakeAccounts(): Accounts {
  const displayNames = new Map(Object.values(USERS).map((user) => [user.id, user.name]));
  const hashtags = new Map(
    Object.values(USERS).map((user) => [user.id, HASHTAGS[user.name.toLowerCase()] ?? ""]),
  );

  function identityOf(userId: string): AccountIdentity | null {
    const displayName = displayNames.get(userId);
    const hashtag = hashtags.get(userId);
    if (!displayName || !hashtag) return null;
    return { displayName, hashtag, accountId: `${displayName}#${hashtag}` };
  }

  function users(): SessionUser[] {
    return Object.values(USERS).map((user) => ({
      ...user,
      name: displayNames.get(user.id) ?? user.name,
    }));
  }

  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      if (!name) return null;
      const user = (USERS as Record<string, SessionUser>)[name];
      if (!user) return null;
      return { ...user, name: displayNames.get(user.id) ?? user.name };
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(users().filter((user) => wanted.has(user.id)).map((user) => [user.id, user]));
    },
    async userByEmail(email) {
      const wanted = email.trim().toLowerCase();
      return users().find((user) => user.email.toLowerCase() === wanted) ?? null;
    },
    async userByAccountId(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return (
        users().find((user) => identityOf(user.id)?.accountId.toLowerCase() === wanted) ?? null
      );
    },
    async identities(ids) {
      const wanted = new Set(ids);
      const found = new Map<string, AccountIdentity>();
      for (const user of Object.values(USERS)) {
        const identity = identityOf(user.id);
        if (identity && wanted.has(user.id)) found.set(user.id, identity);
      }
      return found;
    },
    async identity(userId) {
      return identityOf(userId);
    },
    async accountIdTaken(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return [...displayNames.keys()].some(
        (userId) => identityOf(userId)?.accountId.toLowerCase() === wanted,
      );
    },
    async rename(userId, displayName, hashtag) {
      const wanted = `${displayName.trim()}#${hashtag.trim()}`.toLowerCase();
      const taken = [...displayNames.keys()].some(
        (other) => other !== userId && identityOf(other)?.accountId.toLowerCase() === wanted,
      );
      if (taken) return { ok: false, taken: true };
      displayNames.set(userId, displayName.trim());
      hashtags.set(userId, hashtag.trim());
      const identity = identityOf(userId);
      if (!identity) return { ok: false, taken: true };
      return { ok: true, identity, headers: new Headers() };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return 0;
    },
  };
}

function setup() {
  const store = createMemoryStore({ now: () => NOW });
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    accounts: fakeAccounts(),
    now: () => NOW,
  });
  return { app, store };
}

async function asJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

async function createPod(
  app: ReturnType<typeof createApp>,
  overrides: Record<string, unknown> = {},
): Promise<CreatePodResponse> {
  const response = await app.request("/api/pods", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Tuesday_Pod#Pod",
      tagline: null,
      isPrivate: false,
      players: [
        { name: "Ana", commanderCardId: null },
        { name: "Ben", commanderCardId: null },
      ],
      ...overrides,
    }),
  });
  expect(response.status).toBe(201);
  return asJson<CreatePodResponse>(response);
}

async function roster(app: ReturnType<typeof createApp>, podName: string): Promise<PlayerListResponse> {
  const response = await app.request(`/api/pods/${encodeURIComponent(podName)}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

async function claimName(
  app: ReturnType<typeof createApp>,
  podName: string,
  playerId: string,
  ownerToken: string,
  accountId: string,
): Promise<void> {
  const response = await app.request(`/api/pods/${encodeURIComponent(podName)}/players/${playerId}/link`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...owner(ownerToken) },
    body: JSON.stringify({ accountId }),
  });
  expect(response.status).toBe(200);
}

async function saveGame(
  app: ReturnType<typeof createApp>,
  podName: string,
  ownerToken: string,
  players: PlayerListResponse["players"],
  winnerId: string,
  playedOn = "2026-11-02",
): Promise<void> {
  const response = await app.request(`/api/pods/${encodeURIComponent(podName)}/games`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...owner(ownerToken) },
    body: JSON.stringify({
      playedOn,
      winnerId,
      table: players.map((player) => ({
        playerId: player.id,
        commanderCardId: null,
        turnOneSolRing: false,
      })),
      howWon: "A long game",
      oneSidedness: 3,
      notes: null,
      turnCount: 9,
      bracket: 3,
    }),
  });
  expect(response.status).toBe(201);
}

const savedCard: PlayerCard = {
  ...DEFAULT_PLAYER_CARD,
  body: "slim",
  hair: "bun",
  colors: ["W", "U"],
  flavor: "Counted, then counted again.",
};

describe("a public profile", () => {
  it("counts an account's games over several pods, and pod by pod", async () => {
    const { app } = setup();

    const first = await createPod(app, { name: "Tuesday_Pod#Pod" });
    const second = await createPod(app, { name: "Thursday_Pod#Pod", isPrivate: true });

    for (const created of [first, second]) {
      const ana = (await roster(app, created.pod.name)).players.find((player) => player.name === "Ana");
      if (!ana) throw new Error("missing Ana");
      await claimName(app, created.pod.name, ana.id, created.ownerToken, "Alice#the_Archivist");
    }

    // Two games in the first pod (Ana wins one) and three in the private second
    // (Ana wins two), each with the whole roster at the table.
    const firstPlayers = (await roster(app, first.pod.name)).players;
    const secondPlayers = (await roster(app, second.pod.name)).players;
    const firstAna = firstPlayers.find((player) => player.name === "Ana");
    const secondAna = secondPlayers.find((player) => player.name === "Ana");
    const firstBen = firstPlayers.find((player) => player.name === "Ben");
    const secondBen = secondPlayers.find((player) => player.name === "Ben");
    if (!firstAna || !secondAna || !firstBen || !secondBen) throw new Error("missing the roster");

    await saveGame(app, first.pod.name, first.ownerToken, firstPlayers, firstAna.id, "2026-11-02");
    await saveGame(app, first.pod.name, first.ownerToken, firstPlayers, firstBen.id, "2026-11-09");
    await saveGame(app, second.pod.name, second.ownerToken, secondPlayers, secondAna.id, "2026-11-16");
    await saveGame(app, second.pod.name, second.ownerToken, secondPlayers, secondAna.id, "2026-11-23");
    await saveGame(app, second.pod.name, second.ownerToken, secondPlayers, secondBen.id, "2026-11-30");

    // A saved card stands for the account on its profile.
    const card = await app.request("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...asUser("alice") },
      body: JSON.stringify({ card: savedCard }),
    });
    expect(card.status).toBe(200);

    const response = await app.request("/api/u/Alice/the_Archivist");
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain(USERS.alice.email);
    const { profile } = JSON.parse(text) as PublicProfileResponse;

    expect(profile.identity).toEqual({
      displayName: "Alice",
      hashtag: "the_Archivist",
      accountId: "Alice#the_Archivist",
    });
    expect(profile.card).toEqual(savedCard);
    expect(profile.totals).toEqual({ games: 5, wins: 3, rate: 3 / 5 });

    // Newest pod first, each carrying the name and the record in that pod.
    expect(profile.pods.map((entry) => entry.pod.name)).toEqual(["Thursday_Pod#Pod", "Tuesday_Pod#Pod"]);
    expect(profile.pods[0]?.pod.isPrivate).toBe(true);
    expect(profile.pods[0]?.record).toEqual({ games: 3, wins: 2, rate: 2 / 3 });
    expect(profile.pods[1]?.record).toEqual({ games: 2, wins: 1, rate: 1 / 2 });
    expect(profile.pods[0]?.player?.name).toBe("Ana");
    expect(profile.pods[0]?.players).toHaveLength(2);
    expect(profile.pods[0]?.pod.banner.scene).toBe("void");

    // The level and title are the ones the account's experience reaches.
    const expectedPoints = profile.progress.points;
    expect(profile.progress.level).toBe(levelFor(expectedPoints));
    expect(profile.progress.title).toBe(titleFor(levelFor(expectedPoints)));
    expect(profile.progress.toNextLevel).toBe(pointsToNextLevel(expectedPoints));
    expect(profile.progress.games).toBe(5);
    expect(profile.progress.wins).toBe(3);
    expect(profile.progress.displayName).toBe("Alice");

    // The trophy count is every player trophy the account's names earned.
    const trophyResponses = await Promise.all(
      [first.pod.name, second.pod.name].map(async (podName) => {
        const answer = await app.request(`/api/pods/${encodeURIComponent(podName)}/trophies`);
        expect(answer.status).toBe(200);
        return asJson<PodTrophiesResponse>(answer);
      }),
    );
    const earned = trophyResponses
      .flatMap((entry) => entry.awards)
      .filter(
        (award) =>
          award.owner === "player" &&
          (award.playerId === firstAna.id || award.playerId === secondAna.id),
      );
    expect(profile.progress.trophies).toBe(earned.length);
  });

  it("matches the address ignoring case, and answers a name nobody has", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const ana = (await roster(app, created.pod.name)).players.find((player) => player.name === "Ana");
    if (!ana) throw new Error("missing Ana");
    await claimName(app, created.pod.name, ana.id, created.ownerToken, "Alice#the_Archivist");

    const lower = await app.request("/api/u/alice/the_archivist");
    expect(lower.status).toBe(200);
    expect((await asJson<PublicProfileResponse>(lower)).profile.identity.accountId).toBe(
      "Alice#the_Archivist",
    );

    const unknown = await app.request("/api/u/Nobody/here");
    expect(unknown.status).toBe(404);
    expect((await asJson<ApiError>(unknown)).code).toBe("not_found");

    const badHashtag = await app.request("/api/u/Alice/bad%20name");
    expect(badHashtag.status).toBe(404);

    const emptyName = await app.request("/api/u/%20/the_Archivist");
    expect(emptyName.status).toBe(404);

    // An account with an ID but no claimed name still has a profile, with no pods.
    const bob = await app.request("/api/u/Bob/goblin");
    expect(bob.status).toBe(200);
    expect((await asJson<PublicProfileResponse>(bob)).profile).toMatchObject({
      totals: { games: 0, wins: 0, rate: 0 },
      pods: [],
    });

    // Each half of the address is encoded, so a display name may hold a slash.
    const slash = await app.request("/api/u/A%2FB/slash");
    expect(slash.status).toBe(200);
    expect((await asJson<PublicProfileResponse>(slash)).profile.identity.displayName).toBe("A/B");
  });

  it("does not answer an incomplete address", async () => {
    const { app } = setup();

    for (const path of ["/api/u/Alice", "/api/u/Alice/the_Archivist/extra", "/api/u/"]) {
      const response = await app.request(path);
      expect(response.status).toBe(404);
    }
  });
});

describe("the extended stats on a public profile", () => {
  type App = ReturnType<typeof createApp>;
  const json = { "Content-Type": "application/json" };

  /** A pod where Ana is Alice's name and Ben is Bob's, with a game each of them won. */
  async function sharedPod(app: App): Promise<void> {
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ana = players.find((player) => player.name === "Ana");
    const ben = players.find((player) => player.name === "Ben");
    if (!ana || !ben) throw new Error("missing the roster");
    await claimName(app, created.pod.name, ana.id, created.ownerToken, "Alice#the_Archivist");
    await claimName(app, created.pod.name, ben.id, created.ownerToken, "Bob#goblin");
    await saveGame(app, created.pod.name, created.ownerToken, players, ana.id);
    await saveGame(app, created.pod.name, created.ownerToken, players, ben.id, "2026-11-09");
  }

  /** The account's settings as the page sends them: all together, with the default for any the test leaves out. A test may also send what is not a setting, to see it refused. */
  async function choose(
    app: App,
    changes: Record<string, unknown>,
    user: keyof typeof USERS = "alice",
  ) {
    return app.request("/api/me/settings", {
      method: "PATCH",
      headers: { ...json, ...asUser(user) },
      body: JSON.stringify({ ...DEFAULT_ACCOUNT_SETTINGS, ...changes }),
    });
  }

  async function aliceAs(app: App, headers: Record<string, string> = {}) {
    const response = await app.request("/api/u/Alice/the_Archivist", { headers });
    expect(response.status).toBe(200);
    return (await asJson<PublicProfileResponse>(response)).profile;
  }

  it("answer the settings with the defaults until the account changes them", async () => {
    const { app } = setup();
    const response = await app.request("/api/me/settings", { headers: asUser("alice") });
    expect(response.status).toBe(200);
    expect((await asJson<MySettingsResponse>(response)).settings).toEqual(DEFAULT_ACCOUNT_SETTINGS);
  });

  it("are for everyone until the account keeps them to itself", async () => {
    const { app } = setup();
    await sharedPod(app);

    const shown = await aliceAs(app);
    expect(shown.extendedStats).toBe(true);
    expect(shown.pods[0]?.record).toEqual({ games: 2, wins: 1, rate: 0.5 });

    const saved = await choose(app, { statsVisibility: "private" });
    expect(saved.status).toBe(200);
    expect((await asJson<UpdateMySettingsResponse>(saved)).settings).toEqual({
      ...DEFAULT_ACCOUNT_SETTINGS,
      statsVisibility: "private",
    });

    // A visitor who is not signed in, and another account, get the pod without its record.
    for (const headers of [{}, asUser("bob")]) {
      const hidden = await aliceAs(app, headers);
      expect(hidden.extendedStats).toBe(false);
      expect(hidden.pods[0]?.record).toBeNull();
      expect(hidden.pods[0]?.player?.name).toBe("Ana");
      // The card's own figures stay: a pod's standings already show them.
      expect(hidden.totals).toEqual({ games: 2, wins: 1, rate: 0.5 });
    }

    // The account itself still reads its own record.
    const own = await aliceAs(app, asUser("alice"));
    expect(own.extendedStats).toBe(true);
    expect(own.pods[0]?.record).toEqual({ games: 2, wins: 1, rate: 0.5 });
  });

  it("are shown to the accounts in one of the account's pods at My pods, and to nobody else", async () => {
    const { app } = setup();
    await sharedPod(app);
    expect((await choose(app, { statsVisibility: "pods" })).status).toBe(200);

    // Bob has a name in Alice's pod; Dave is signed in but shares no pod with her.
    expect((await aliceAs(app, asUser("bob"))).extendedStats).toBe(true);
    expect((await aliceAs(app, asUser("dave"))).extendedStats).toBe(false);
    expect((await aliceAs(app)).extendedStats).toBe(false);
    expect((await aliceAs(app, asUser("alice"))).extendedStats).toBe(true);
  });

  it("keeps the whole profile from everyone but the account and the players in its pods at My pods", async () => {
    const { app } = setup();
    await sharedPod(app);
    expect((await choose(app, { profileVisibility: "pods" })).status).toBe(200);

    // Bob has a name in Alice's pod; Dave is signed in but shares no pod with her.
    expect((await aliceAs(app, asUser("bob"))).identity.accountId).toBe("Alice#the_Archivist");
    expect((await aliceAs(app, asUser("alice"))).identity.accountId).toBe("Alice#the_Archivist");

    for (const headers of [asUser("dave"), {}]) {
      const closed = await app.request("/api/u/Alice/the_Archivist", { headers });
      expect(closed.status, JSON.stringify(headers)).toBe(403);
      const text = await closed.text();
      expect((JSON.parse(text) as ApiError).code).toBe("private_profile");
      // Nothing of the profile travels with the refusal.
      expect(text).not.toContain("Ana");
    }
  });

  it("leaves the pods out of the profile for everyone but the account, while the pods are not shown", async () => {
    const { app } = setup();
    await sharedPod(app);
    expect((await choose(app, { showPods: false })).status).toBe(200);

    const hidden = await aliceAs(app, asUser("bob"));
    expect(hidden.podsShown).toBe(false);
    expect(hidden.pods).toEqual([]);
    // The card's figures and the cells over every pod stay.
    expect(hidden.totals).toEqual({ games: 2, wins: 1, rate: 0.5 });
    expect(hidden.extendedStats).toBe(true);

    const own = await aliceAs(app, asUser("alice"));
    expect(own.podsShown).toBe(true);
    expect(own.pods).toHaveLength(1);
  });

  it("saves every setting together and answers them as they were saved", async () => {
    const { app } = setup();
    const saved = await choose(app, { profileVisibility: "pods", showPods: false, statsVisibility: "private" });
    expect(saved.status).toBe(200);
    const expected: AccountSettings = { profileVisibility: "pods", showPods: false, statsVisibility: "private" };
    expect((await asJson<UpdateMySettingsResponse>(saved)).settings).toEqual(expected);

    const read = await app.request("/api/me/settings", { headers: asUser("alice") });
    expect((await asJson<MySettingsResponse>(read)).settings).toEqual(expected);
  });

  it("refuse a choice that is not one of the three, and a visitor who is not signed in", async () => {
    const { app } = setup();

    for (const body of [{ statsVisibility: "nobody" }, { statsVisibility: "" }, { statsVisibility: null }, { statsVisibility: 3 }, {}]) {
      const refused = await app.request("/api/me/settings", {
        method: "PATCH",
        headers: { ...json, ...asUser("alice") },
        body: JSON.stringify(body),
      });
      expect(refused.status, JSON.stringify(body)).toBe(400);
      expect((await asJson<ApiError>(refused)).fields).toHaveProperty("statsVisibility");
    }

    for (const [change, field] of [
      [{ profileVisibility: "friends" }, "profileVisibility"],
      [{ profileVisibility: null }, "profileVisibility"],
      [{ showPods: "yes" }, "showPods"],
    ] as const) {
      const refused = await choose(app, change);
      expect(refused.status, JSON.stringify(change)).toBe(400);
      expect((await asJson<ApiError>(refused)).fields).toHaveProperty(field);
    }

    expect((await app.request("/api/me/settings")).status).toBe(401);
    const stranger = await app.request("/api/me/settings", {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({ statsVisibility: "private" }),
    });
    expect(stranger.status).toBe(401);
  });
});
