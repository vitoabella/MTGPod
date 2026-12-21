import { describe, expect, it } from "vitest";

import type { AccountIdentity, ApiError, CreatePodResponse, PlayerListResponse, PodAccess, PodResponse } from "../shared/api";
import { POD_DELETION_DAYS, podDeletionDueAt } from "../shared/pod-deletion";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { createMemoryStore } from "./store-memory";

const USERS = {
  ada: { id: "user-ada", email: "ada@example.com", name: "Ada" },
  bob: { id: "user-bob", email: "bob@example.com", name: "Bob" },
} satisfies Record<string, SessionUserLike>;

type SessionUserLike = { id: string; email: string; name: string };

/** Each test account's hashtag name, by its display name in lower case. */
const HASHTAGS: Record<string, string> = { ada: "the_Archivist", bob: "goblin" };

/** Accounts read from a test-only header, so these tests never touch Better Auth or a database. */
function fakeAccounts(): Accounts {
  const identityOf = (userId: string): AccountIdentity | null => {
    const user = Object.values(USERS).find((candidate) => candidate.id === userId);
    const hashtag = user ? HASHTAGS[user.name.toLowerCase()] : undefined;
    return user && hashtag ? { displayName: user.name, hashtag, accountId: `${user.name}#${hashtag}` } : null;
  };

  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      return name ? ((USERS as Record<string, SessionUserLike>)[name] ?? null) : null;
    },
    async profiles(ids) {
      return new Map(Object.values(USERS).filter((user) => ids.includes(user.id)).map((user) => [user.id, user]));
    },
    async userByEmail(email) {
      const wanted = email.trim().toLowerCase();
      return Object.values(USERS).find((user) => user.email.toLowerCase() === wanted) ?? null;
    },
    async userByAccountId(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return Object.values(USERS).find((user) => identityOf(user.id)?.accountId.toLowerCase() === wanted) ?? null;
    },
    async identities(ids) {
      return new Map(
        Object.values(USERS).flatMap((user) => {
          const identity = identityOf(user.id);
          return identity && ids.includes(user.id) ? [[user.id, identity] as const] : [];
        }),
      );
    },
    async identity(userId) {
      return identityOf(userId);
    },
    async accountIdTaken(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return Object.values(USERS).some((user) => identityOf(user.id)?.accountId.toLowerCase() === wanted);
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

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;

const asUser = (name: keyof typeof USERS) => ({ "x-test-user": name });
const owner = (key: string) => ({ "x-owner-key": key });

const DAY_MS = 86_400_000;

/** An app over the in-memory store, whose clock the test moves. */
function setup() {
  const start = new Date(2026, 11, 20, 12, 0, 0);
  let clock = start;
  const store = createMemoryStore({ now: () => clock });
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    accounts: fakeAccounts(),
    now: () => clock,
  });
  return {
    app,
    store,
    start,
    /** Moves the clock by a number of days, and an optional number of milliseconds on top. */
    daysLater(days: number, ms = 0) {
      clock = new Date(start.getTime() + days * DAY_MS + ms);
      return clock;
    },
  };
}

async function createPod(app: ReturnType<typeof createApp>): Promise<CreatePodResponse> {
  const response = await app.request("/api/pods", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Deletion_Check#Pod",
      tagline: null,
      isPrivate: false,
      players: [
        { name: "Ana", commanderCardId: null },
        { name: "Ben", commanderCardId: null },
      ],
    }),
  });
  expect(response.status).toBe(201);
  return asJson<CreatePodResponse>(response);
}

/** Puts a second account in the pod, so that it is no longer its owner's alone. */
async function joinBob(app: ReturnType<typeof createApp>, created: CreatePodResponse): Promise<void> {
  const response = await app.request(`${podUrl(created.pod.name)}/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...owner(created.ownerToken) },
    body: JSON.stringify({ email: "bob@example.com", role: "member" }),
  });
  expect(response.status).toBe(201);
}

const podUrl = (name: string) => `/api/pods/${encodeURIComponent(name)}`;

async function roster(app: ReturnType<typeof createApp>, name: string): Promise<PlayerListResponse> {
  const response = await app.request(`${podUrl(name)}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

/** A game Ana won, at the table with Ben. */
function gameBody(players: PlayerListResponse["players"]) {
  return {
    playedOn: "2026-12-18",
    winnerId: players[0]?.id,
    table: players.slice(0, 2).map((player) => ({ playerId: player.id, commanderCardId: null, turnOneSolRing: false })),
    howWon: "Overrun on turn 8",
    oneSidedness: 4,
    notes: null,
    turnCount: 8,
    bracket: 3,
  };
}

async function accessOf(app: ReturnType<typeof createApp>, name: string, headers: Record<string, string> = {}) {
  const response = await app.request(`${podUrl(name)}/access`, { headers });
  expect(response.status).toBe(200);
  return asJson<PodAccess>(response);
}

async function refusal(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  expect((await asJson<ApiError>(response)).code).toBe(code);
}

describe("a pod's deletion", () => {
  it("starts with no deletion, and its day falls sixty days after the request", () => {
    const requestedAt = new Date(2026, 11, 20, 12, 0, 0);
    expect(podDeletionDueAt(requestedAt, false)).toEqual(new Date(2027, 1, 18, 12, 0, 0));
    expect(podDeletionDueAt(requestedAt, true)).toEqual(requestedAt);
    expect(POD_DELETION_DAYS).toBe(60);
  });

  it("deletes the pod at once when the owner is the only one in it", async () => {
    const { app, start, daysLater } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const key = owner(created.ownerToken);
    // The roster holds names nobody has claimed. They are the creator's own entries, not people in the pod.
    const players = await roster(app, name);
    expect(players.players.every((player) => !player.claimed)).toBe(true);
    const json = { "Content-Type": "application/json", ...key };
    const saved = await app.request(`${podUrl(name)}/games`, {
      method: "POST",
      headers: json,
      body: JSON.stringify(gameBody(players.players)),
    });
    expect(saved.status).toBe(201);

    const asked = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: key });
    expect(asked.status).toBe(201);
    const { pod } = await asJson<PodResponse>(asked);
    expect(pod.deletion).toEqual({
      requestedAt: start.toISOString(),
      dueAt: start.toISOString(),
      deleted: true,
      // The owner holds the owner link and is not signed in, so no account is named.
      requestedBy: { kind: "ownerLink" },
    });

    // The pod is nobody's from that moment, with no day of waiting: its key stops working and nothing brings it back.
    daysLater(1);
    expect(await accessOf(app, name, key)).toMatchObject({
      isOwner: false,
      canRecord: false,
      canClaim: false,
      deletesAtOnce: false,
    });
    await refusal(await app.request(`${podUrl(name)}/deletion`, { method: "DELETE", headers: key }), 403, "pod_deleted");
    await refusal(
      await app.request(`${podUrl(name)}/games`, { method: "POST", headers: json, body: JSON.stringify(gameBody(players.players)) }),
      403,
      "pod_deleted",
    );
    // Nothing was removed: the game the pod recorded still stands in its statistics.
    const stats = await app.request(`${podUrl(name)}/stats?season=all`);
    expect(stats.status).toBe(200);
    expect(await stats.text()).toContain("Ana");
  });

  it("deletes the pod at once for an owner whose own account is the only one in it", async () => {
    const { app, start } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const attached = await app.request(`${podUrl(name)}/owner`, {
      method: "POST",
      headers: { ...owner(created.ownerToken), ...asUser("ada") },
    });
    expect(attached.status).toBe(200);

    const asked = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: asUser("ada") });
    expect(asked.status).toBe(201);
    expect((await asJson<PodResponse>(asked)).pod.deletion).toEqual({
      requestedAt: start.toISOString(),
      dueAt: start.toISOString(),
      deleted: true,
      requestedBy: { kind: "account", name: "Ada#the_Archivist" },
    });
  });

  it("tells an owner whether a deletion would be at once, and waits once anyone else is in the pod", async () => {
    const { app, start } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const key = owner(created.ownerToken);
    expect(await accessOf(app, name, key)).toMatchObject({ isOwner: true, deletesAtOnce: true });
    expect(await accessOf(app, name)).toMatchObject({ isOwner: false, deletesAtOnce: false });

    await joinBob(app, created);
    expect(await accessOf(app, name, key)).toMatchObject({ isOwner: true, deletesAtOnce: false });

    // The pod is archived first, so that the other account is told and an owner can still cancel.
    const asked = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: key });
    expect(asked.status).toBe(201);
    expect((await asJson<PodResponse>(asked)).pod.deletion).toMatchObject({
      requestedAt: start.toISOString(),
      dueAt: podDeletionDueAt(start, false).toISOString(),
      deleted: false,
    });
  });

  it("archives the pod at an owner's ask, names the owner, and says when the pod is deleted", async () => {
    const { app, start } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    // Another account in the pod makes the deletion wait, so that they are told.
    await joinBob(app, created);
    expect(created.pod.deletion).toBeNull();

    const asked = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: owner(created.ownerToken) });
    expect(asked.status).toBe(201);
    const { pod } = await asJson<PodResponse>(asked);
    expect(pod.deletion).toEqual({
      requestedAt: start.toISOString(),
      dueAt: podDeletionDueAt(start, false).toISOString(),
      deleted: false,
      // The owner holds the owner link and is not signed in, so no account is named.
      requestedBy: { kind: "ownerLink" },
    });

    // Everyone who opens the pod is told, and the pod is archived: nothing can be recorded or claimed in it.
    const shown = await asJson<PodResponse>(await app.request(podUrl(name)));
    expect(shown.pod.deletion).toEqual(pod.deletion);
    expect(await accessOf(app, name, owner(created.ownerToken))).toMatchObject({ isOwner: true, canRecord: false, canClaim: false });
    expect(await accessOf(app, name)).toMatchObject({ isOwner: false, canRecord: false, canClaim: false });
  });

  it("names a signed-in owner by the ID of their account", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const attached = await app.request(`${podUrl(name)}/owner`, {
      method: "POST",
      headers: { ...owner(created.ownerToken), ...asUser("ada") },
    });
    expect(attached.status).toBe(200);

    const asked = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: asUser("ada") });
    expect(asked.status).toBe(201);
    expect((await asJson<PodResponse>(asked)).pod.deletion?.requestedBy).toEqual({ kind: "account", name: "Ada#the_Archivist" });
  });

  it("is refused to anyone who is not an owner", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const url = `${podUrl(name)}/deletion`;

    await refusal(await app.request(url, { method: "POST" }), 401, "owner_key_required");
    // The invite link's key records games and claims names; it never owns the pod.
    const invite = await app.request(`${podUrl(name)}/invite-link`, { method: "POST", headers: owner(created.ownerToken) });
    const { inviteToken } = await asJson<{ inviteToken: string }>(invite);
    await refusal(await app.request(url, { method: "POST", headers: owner(inviteToken) }), 403, "not_owner");
    // A signed-in account that has no role in the pod.
    await refusal(await app.request(url, { method: "POST", headers: asUser("bob") }), 403, "not_allowed");

    expect((await asJson<PodResponse>(await app.request(podUrl(name)))).pod.deletion).toBeNull();
  });

  it("refuses every change to the archived pod, for its owner too, while it can still be read", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const players = await roster(app, name);
    // Another account in the pod keeps the deletion waiting, so that the archive can be checked.
    await joinBob(app, created);
    const key = owner(created.ownerToken);
    const json = { "Content-Type": "application/json", ...key };

    const saved = await app.request(`${podUrl(name)}/games`, { method: "POST", headers: json, body: JSON.stringify(gameBody(players.players)) });
    expect(saved.status).toBe(201);

    expect((await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: key })).status).toBe(201);

    const playerId = players.players[0]?.id ?? "";
    const changes: [string, string, unknown][] = [
      ["PATCH", podUrl(name), { tagline: "A new tagline" }],
      ["PATCH", `${podUrl(name)}/banner`, { scene: "city" }],
      ["POST", `${podUrl(name)}/games`, gameBody(players.players)],
      ["POST", `${podUrl(name)}/players`, { name: "New Player", commanderCardId: null }],
      ["DELETE", `${podUrl(name)}/players/${playerId}`, undefined],
      ["POST", `${podUrl(name)}/players/${playerId}/claim-link`, {}],
      ["POST", `${podUrl(name)}/members`, { email: "bob@example.com", role: "member" }],
      ["POST", `${podUrl(name)}/invite-link`, {}],
      ["POST", `${podUrl(name)}/owner`, {}],
    ];
    for (const [method, path, body] of changes) {
      const response = await app.request(path, { method, headers: json, body: body === undefined ? undefined : JSON.stringify(body) });
      await refusal(response, 403, "pod_pending_deletion");
    }

    // Reading is untouched: the pod, its roster and its statistics still answer.
    for (const path of [podUrl(name), `${podUrl(name)}/players`, `${podUrl(name)}/access`, `${podUrl(name)}/stats?season=all`]) {
      expect((await app.request(path, { headers: key })).status).toBe(200);
    }
  });

  it("is cancelled by another owner, after which the pod can be changed again", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    // Two accounts are made owners beside the owner link.
    for (const user of ["ada", "bob"] as const) {
      const attached = await app.request(`${podUrl(name)}/owner`, {
        method: "POST",
        headers: { ...owner(created.ownerToken), ...asUser(user) },
      });
      expect(attached.status).toBe(200);
    }
    expect((await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: asUser("ada") })).status).toBe(201);

    const cancelled = await app.request(`${podUrl(name)}/deletion`, { method: "DELETE", headers: asUser("bob") });
    expect(cancelled.status).toBe(200);
    expect((await asJson<PodResponse>(cancelled)).pod.deletion).toBeNull();
    expect(await accessOf(app, name, asUser("bob"))).toMatchObject({ isOwner: true, canRecord: true });

    const renamed = await app.request(podUrl(name), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...asUser("bob") },
      body: JSON.stringify({ tagline: "Back in play" }),
    });
    expect(renamed.status).toBe(200);
    expect((await asJson<PodResponse>(renamed)).pod.tagline).toBe("Back in play");
  });

  it("keeps the first request when an owner asks again", async () => {
    const { app, start, daysLater } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    // Another account in the pod makes the deletion wait, so that there is a request to keep.
    await joinBob(app, created);

    expect((await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: owner(created.ownerToken) })).status).toBe(201);
    daysLater(5);
    const again = await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: owner(created.ownerToken) });
    expect(again.status).toBe(201);
    expect((await asJson<PodResponse>(again)).pod.deletion?.requestedAt).toBe(start.toISOString());
  });

  it("deletes the pod on the sixtieth day, and nothing brings it back", async () => {
    const { app, daysLater } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    const players = await roster(app, name);
    // Another account in the pod makes the deletion wait for its sixty days.
    await joinBob(app, created);
    const saved = await app.request(`${podUrl(name)}/games`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...owner(created.ownerToken) },
      body: JSON.stringify(gameBody(players.players)),
    });
    expect(saved.status).toBe(201);
    expect((await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: owner(created.ownerToken) })).status).toBe(201);

    // One moment short of the day, the pod is still only pending.
    daysLater(POD_DELETION_DAYS, -1);
    expect((await asJson<PodResponse>(await app.request(podUrl(name)))).pod.deletion?.deleted).toBe(false);

    daysLater(POD_DELETION_DAYS);
    const deleted = await asJson<PodResponse>(await app.request(podUrl(name)));
    expect(deleted.pod.deletion?.deleted).toBe(true);

    // The pod is nobody's now: neither key works, no owner may cancel, and nothing can be recorded.
    await refusal(await app.request(`${podUrl(name)}/deletion`, { method: "DELETE", headers: owner(created.ownerToken) }), 403, "pod_deleted");
    expect(await accessOf(app, name, owner(created.ownerToken))).toMatchObject({ isOwner: false, canRecord: false, canClaim: false });
    const change = await app.request(`${podUrl(name)}/games`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...owner(created.ownerToken) },
      body: JSON.stringify(gameBody(players.players)),
    });
    await refusal(change, 403, "pod_deleted");

    // Nothing was removed: the game the pod recorded still stands in its statistics.
    const stats = await app.request(`${podUrl(name)}/stats?season=all`);
    expect(stats.status).toBe(200);
    expect(await stats.text()).toContain("Ana");
  });

  it("is not cancelled by anyone who is not an owner", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const name = created.pod.name;
    // Another account in the pod makes the deletion wait, so that there is a deletion to cancel.
    await joinBob(app, created);
    expect((await app.request(`${podUrl(name)}/deletion`, { method: "POST", headers: owner(created.ownerToken) })).status).toBe(201);

    await refusal(await app.request(`${podUrl(name)}/deletion`, { method: "DELETE" }), 401, "owner_key_required");
    await refusal(
      await app.request(`${podUrl(name)}/deletion`, { method: "DELETE", headers: asUser("bob") }),
      403,
      "not_allowed",
    );
    expect((await asJson<PodResponse>(await app.request(podUrl(name)))).pod.deletion?.deleted).toBe(false);
  });
});
