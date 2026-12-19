import { describe, expect, it, vi } from "vitest";

import type { AdminResponse, AdministratorResponse, ApiError, MeResponse, SessionUser } from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { createRequestRecord } from "./record";
import { createMemorySiteStore } from "./site-store";
import { createMemoryStore } from "./store-memory";

const NOW = new Date(2026, 11, 16, 12, 0, 0);

const USERS = {
  vito: { id: "user-vito", email: "vito@example.com", name: "Vito" },
  sam: { id: "user-sam", email: "sam@example.com", name: "Sam" },
  ada: { id: "user-ada", email: "ada@example.com", name: "Ada" },
} satisfies Record<string, SessionUser>;

/** Reads a test-only header, so the tests never touch the sign-in service or a database. */
function fakeAccounts(): Accounts {
  const users = () => Object.values(USERS);
  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      return name ? ((USERS as Record<string, SessionUser>)[name] ?? null) : null;
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(users().filter((user) => wanted.has(user.id)).map((user) => [user.id, user]));
    },
    async userByEmail(email) {
      return users().find((user) => user.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
    },
    async userByAccountId() {
      return null;
    },
    async identities() {
      return new Map();
    },
    async identity() {
      return null;
    },
    async accountIdTaken() {
      return false;
    },
    async rename() {
      return { ok: false, taken: true };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return Object.keys(USERS).length;
    },
  };
}

function setup() {
  const site = createMemorySiteStore();
  const store = createMemoryStore({ now: () => NOW });
  const record = createRequestRecord(NOW);
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    site,
    record,
    accounts: fakeAccounts(),
    now: () => NOW,
  });
  return { app, site, store, record };
}

const as = (name: keyof typeof USERS) => ({ "x-test-user": name });

/** A game of `playedOn` at which every named player sat down; the first of them won. */
function gameAt(playedOn: string, playerIds: string[]) {
  return {
    playedOn,
    winnerId: playerIds[0]!,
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

async function errorBody(response: Response): Promise<ApiError> {
  return (await response.json()) as ApiError;
}

function post(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("the administrator's gate", () => {
  it("asks a visitor who is not signed in to sign in", async () => {
    const { app } = setup();

    const response = await app.request("/api/admin");

    expect(response.status).toBe(401);
    expect((await errorBody(response)).code).toBe("sign_in_required");
  });

  it("refuses an account that is signed in but is not an administrator", async () => {
    const { app } = setup();

    const response = await app.request("/api/admin", { headers: as("sam") });

    expect(response.status).toBe(403);
    expect((await errorBody(response)).code).toBe("not_allowed");

    const appointed = await post(app, "/api/admin/administrators", { email: "ada@example.com" }, as("sam"));
    expect(appointed.status).toBe(403);
  });

  it("refuses writes the same way, so nothing can be appointed without the gate", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const removed = await app.request(`/api/admin/administrators/${USERS.vito.id}`, {
      method: "DELETE",
      headers: as("ada"),
    });
    expect(removed.status).toBe(403);
    expect(await site.isAdministrator(USERS.vito.id)).toBe(true);
  });
});

describe("administrators", () => {
  it("lists the administrators for one of them, and says who is asking", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, new Date(NOW.getTime() + 60_000));

    const response = await app.request("/api/admin", { headers: as("vito") });

    expect(response.status).toBe(200);
    const body = (await response.json()) as AdminResponse;
    expect(body.me).toBe(USERS.vito.id);
    // Newest appointment first.
    expect(body.administrators.map((administrator) => administrator.email)).toEqual([
      "ada@example.com",
      "vito@example.com",
    ]);
    expect(body.administrators[1]).toMatchObject({ userId: USERS.vito.id, name: "Vito", accountId: null });
  });

  it("appoints an account by the email it signed up with", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const response = await post(app, "/api/admin/administrators", { email: "Sam@Example.com" }, as("vito"));

    expect(response.status).toBe(201);
    const body = (await response.json()) as AdministratorResponse;
    expect(body.administrator).toMatchObject({ userId: USERS.sam.id, email: "sam@example.com", name: "Sam" });
    expect(await site.isAdministrator(USERS.sam.id)).toBe(true);
  });

  it("refuses an email no account signed up with, an account that is already an administrator, and a bad body", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, NOW);

    const unknown = await post(app, "/api/admin/administrators", { email: "nobody@example.com" }, as("vito"));
    expect(unknown.status).toBe(404);
    expect((await errorBody(unknown)).fields?.email).toBeTruthy();

    const again = await post(app, "/api/admin/administrators", { email: "ada@example.com" }, as("vito"));
    expect(again.status).toBe(409);
    expect((await errorBody(again)).code).toBe("conflict");

    const empty = await post(app, "/api/admin/administrators", {}, as("vito"));
    expect(empty.status).toBe(400);
    expect((await errorBody(empty)).fields?.email).toBeTruthy();
  });

  it("removes an administrator, but never the one who asks", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, NOW);

    const removed = await app.request(`/api/admin/administrators/${USERS.ada.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(removed.status).toBe(204);
    expect(await site.isAdministrator(USERS.ada.id)).toBe(false);

    const myself = await app.request(`/api/admin/administrators/${USERS.vito.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(myself.status).toBe(403);
    expect(await site.isAdministrator(USERS.vito.id)).toBe(true);

    const missing = await app.request(`/api/admin/administrators/${USERS.sam.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(missing.status).toBe(404);
  });
});

describe("the site's figures", () => {
  it("counts what the site holds, joining the names of one account into one person", async () => {
    const { app, site, store } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    // A public pod with six games, two of them inside the last 30 days, and a private pod with one old game.
    const first = await store.createPod({
      slug: "first-pod",
      name: "First Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash-1",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await store.createPod({
      slug: "second-pod",
      name: "Second Pod",
      tagline: null,
      isPrivate: true,
      ownerKeyHash: "hash-2",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Cyd", commanderCardId: null }],
    });
    const [anaOfFirst, ben] = first.players;
    const [anaOfSecond, cyd] = second.players;
    if (!anaOfFirst || !ben || !anaOfSecond || !cyd) throw new Error("The roster was not built.");

    // The same account claimed the name Ana in both pods, so it is one person.
    await store.claimPlayer(first.pod.id, anaOfFirst.id, USERS.vito.id, NOW);
    await store.claimPlayer(second.pod.id, anaOfSecond.id, USERS.vito.id, NOW);

    for (const playedOn of ["2026-06-04", "2026-07-07", "2026-08-11", "2026-10-01", "2026-12-02", "2026-12-10"]) {
      await store.createGame(first.pod.id, gameAt(playedOn, [anaOfFirst.id, ben.id]), null);
    }
    await store.createGame(second.pod.id, gameAt("2026-05-20", [anaOfSecond.id, cyd.id]), null);

    const response = await app.request("/api/admin", { headers: as("vito") });

    expect(response.status).toBe(200);
    // Today is 16 December 2026, so the recent games are those of 2 December and 10 December.
    const body = (await response.json()) as AdminResponse;
    expect(body.statistics).toEqual({
      pods: { all: 2, onBoard: 1, private: 1 },
      players: 4,
      people: 3,
      games: 7,
      accounts: 3,
      recent: { games: 2, people: 2 },
      recentDays: 30,
    });
  });

  it("counts nothing on an empty site, and still names every account", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.ada.id, NOW);

    const body = (await (await app.request("/api/admin", { headers: as("ada") })).json()) as AdminResponse;

    expect(body.statistics).toEqual({
      pods: { all: 0, onBoard: 0, private: 0 },
      players: 0,
      people: 0,
      games: 0,
      accounts: 3,
      recent: { games: 0, people: 0 },
      recentDays: 30,
    });
  });
});

describe("the record of requests and errors", () => {
  it("counts a request that failed once, keeps its error, and answers in the API's usual shape", async () => {
    const { app, site, store } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    // A store that cannot answer makes the leaderboard route throw, as a database outage would.
    store.listPods = async () => {
      throw new Error("the database closed the connection");
    };
    const printed = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const failed = await app.request("/api/leaderboard", { headers: { "x-owner-key": "a-secret-key" } });

    expect(failed.status).toBe(500);
    expect(await errorBody(failed)).toEqual({
      error: "The server failed on that request. Try again.",
      code: "server_error",
    });
    // The error is printed to the server's own log too.
    expect(printed).toHaveBeenCalledTimes(1);
    printed.mockRestore();

    const admin = (await (await app.request("/api/admin", { headers: as("vito") })).json()) as AdminResponse;
    const health = admin.health;
    expect(health.checks).toEqual({ api: "ok", database: "ok", ai: "not configured" });
    // A request is noted once it is answered, so the request asking for these figures is not among them yet.
    expect(health.requests.lastHour).toEqual({ answered: 0, refused: 0, failed: 1 });
    expect(health.errors).toHaveLength(1);
    expect(health.errors[0]).toMatchObject({
      method: "GET",
      path: "/api/leaderboard",
      status: 500,
      message: "the database closed the connection",
    });
    // Only the path is kept: the query string, the headers and the body never enter the record.
    expect(JSON.stringify(health)).not.toContain("a-secret-key");
  });

  it("refused requests are told apart from failed ones, and an unknown route is a refusal", async () => {
    const { app, record } = setup();

    await app.request("/api/admin");
    await app.request("/api/admin", { headers: as("sam") });
    await app.request("/api/nothing-here?q=private@example.com");
    await app.request("/api/leaderboard");

    const snapshot = record.snapshot();
    // The request that asks for the figures is answered before it is noted, so one request has been answered.
    expect(snapshot.requests.lastHour).toEqual({ answered: 1, refused: 3, failed: 0 });
    expect(snapshot.errors).toEqual([]);
    expect(snapshot.requests.slowest.length).toBeLessThanOrEqual(5);
    // Only the path is kept: the query string never enters the record.
    expect(JSON.stringify(snapshot)).not.toContain("private@example.com");
    expect(Object.keys(snapshot.requests.slowest[0] ?? { at: 1 }).sort()).toEqual(["at", "method", "ms", "path", "status"]);
  });
});

describe("the account's profile", () => {
  it("says whether the account is an administrator, so the top bar knows whether to offer the Admin page", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const vito = (await (await app.request("/api/me", { headers: as("vito") })).json()) as MeResponse;
    const sam = (await (await app.request("/api/me", { headers: as("sam") })).json()) as MeResponse;

    expect(vito.siteAdmin).toBe(true);
    expect(sam.siteAdmin).toBe(false);
  });
});
