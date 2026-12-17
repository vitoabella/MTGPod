import { describe, expect, it } from "vitest";

import type {
  AccountIdentity,
  ApiError,
  CreatePodResponse,
  PlayerCard,
  PlayerListResponse,
  PodTrophiesResponse,
  PublicProfileResponse,
  SessionUser,
} from "../shared/api";
import { DEFAULT_PLAYER_CARD } from "../shared/api";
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
      name: "Tuesday Pod",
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

async function roster(app: ReturnType<typeof createApp>, slug: string): Promise<PlayerListResponse> {
  const response = await app.request(`/api/pods/${slug}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

async function claimName(
  app: ReturnType<typeof createApp>,
  slug: string,
  playerId: string,
  ownerToken: string,
  accountId: string,
): Promise<void> {
  const response = await app.request(`/api/pods/${slug}/players/${playerId}/link`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...owner(ownerToken) },
    body: JSON.stringify({ accountId }),
  });
  expect(response.status).toBe(200);
}

async function saveGame(
  app: ReturnType<typeof createApp>,
  slug: string,
  ownerToken: string,
  players: PlayerListResponse["players"],
  winnerId: string,
  playedOn = "2026-11-02",
): Promise<void> {
  const response = await app.request(`/api/pods/${slug}/games`, {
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

    const first = await createPod(app, { name: "Tuesday Pod" });
    const second = await createPod(app, { name: "Thursday Pod", isPrivate: true });

    for (const created of [first, second]) {
      const ana = (await roster(app, created.pod.slug)).players.find((player) => player.name === "Ana");
      if (!ana) throw new Error("missing Ana");
      await claimName(app, created.pod.slug, ana.id, created.ownerToken, "Alice#the_Archivist");
    }

    // Two games in the first pod (Ana wins one) and three in the private second
    // (Ana wins two), each with the whole roster at the table.
    const firstPlayers = (await roster(app, first.pod.slug)).players;
    const secondPlayers = (await roster(app, second.pod.slug)).players;
    const firstAna = firstPlayers.find((player) => player.name === "Ana");
    const secondAna = secondPlayers.find((player) => player.name === "Ana");
    const firstBen = firstPlayers.find((player) => player.name === "Ben");
    const secondBen = secondPlayers.find((player) => player.name === "Ben");
    if (!firstAna || !secondAna || !firstBen || !secondBen) throw new Error("missing the roster");

    await saveGame(app, first.pod.slug, first.ownerToken, firstPlayers, firstAna.id, "2026-11-02");
    await saveGame(app, first.pod.slug, first.ownerToken, firstPlayers, firstBen.id, "2026-11-09");
    await saveGame(app, second.pod.slug, second.ownerToken, secondPlayers, secondAna.id, "2026-11-16");
    await saveGame(app, second.pod.slug, second.ownerToken, secondPlayers, secondAna.id, "2026-11-23");
    await saveGame(app, second.pod.slug, second.ownerToken, secondPlayers, secondBen.id, "2026-11-30");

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
    expect(profile.pods.map((entry) => entry.pod.name)).toEqual(["Thursday Pod", "Tuesday Pod"]);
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
      [first.pod.slug, second.pod.slug].map(async (slug) => {
        const answer = await app.request(`/api/pods/${slug}/trophies`);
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
    const ana = (await roster(app, created.pod.slug)).players.find((player) => player.name === "Ana");
    if (!ana) throw new Error("missing Ana");
    await claimName(app, created.pod.slug, ana.id, created.ownerToken, "Alice#the_Archivist");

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
