import { describe, expect, it } from "vitest";

import type { AccessResponse, AccountIdentity, CreatePodResponse, MeResponse, PlayerListResponse, SessionUser } from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { createMemoryStore } from "./store-memory";

const ADA: SessionUser = { id: "user-ada", email: "ada@example.com", name: "Ada" };
const IDENTITY: AccountIdentity = { displayName: "Ada", hashtag: "the_Archivist", accountId: "Ada#the_Archivist" };

/** One account, read from a test-only header, so these tests never touch Better Auth or a database. */
const accounts: Accounts = {
  async sessionUser(headers) {
    return headers.get("x-test-user") === "ada" ? ADA : null;
  },
  async profiles(ids) {
    return new Map(ids.includes(ADA.id) ? [[ADA.id, ADA] as const] : []);
  },
  async userByEmail(email) {
    return email.trim().toLowerCase() === ADA.email ? ADA : null;
  },
  async userByAccountId(accountId) {
    return accountId.trim().toLowerCase() === IDENTITY.accountId.toLowerCase() ? ADA : null;
  },
  async identities(ids) {
    return new Map(ids.includes(ADA.id) ? [[ADA.id, IDENTITY] as const] : []);
  },
  async identity(userId) {
    return userId === ADA.id ? IDENTITY : null;
  },
  async accountIdTaken(accountId) {
    return accountId.trim().toLowerCase() === IDENTITY.accountId.toLowerCase();
  },
  async rename() {
    return { ok: false, taken: true };
  },
  async carryOverOldHandles() {
    return 0;
  },
  async countAccounts() {
    return 1;
  },
};

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;
const asAda = { "x-test-user": "ada" };

/** A pod whose creator marked the first name as their own. */
async function createPod(app: ReturnType<typeof createApp>, name: string): Promise<CreatePodResponse> {
  const response = await app.request("/api/pods", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      tagline: null,
      isPrivate: false,
      players: [
        { name: "Me", commanderCardId: null },
        { name: "Someone Else", commanderCardId: null },
      ],
      claimedPlayerIndex: 0,
    }),
  });
  expect(response.status).toBe(201);
  return asJson<CreatePodResponse>(response);
}

describe("the creator of a pod", () => {
  it("becomes an owner, not a member, by claiming the name marked as their own", async () => {
    const app = createApp({ db: { query: async () => ({ rows: [] }) }, store: createMemoryStore(), accounts });
    const created = await createPod(app, "Creator_Role#Pod");
    const base = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const players = (await asJson<PlayerListResponse>(await app.request(`${base}/players`))).players;
    const mine = players.find((player) => player.creator);
    expect(mine?.name).toBe("Me");

    const claimed = await app.request(`${base}/players/${mine!.id}/claim`, {
      method: "POST",
      // The invite link's key stands in for the personal link the creator was sent.
      headers: { ...asAda, "x-owner-key": created.ownerToken },
    });
    expect(claimed.status).toBe(200);

    // The account owns the pod without holding any key.
    const access = await asJson<AccessResponse>(await app.request(`${base}/access`, { headers: asAda }));
    expect(access).toMatchObject({ isOwner: true, canRecord: true, role: "owner" });

    const me = await asJson<MeResponse>(await app.request("/api/me", { headers: asAda }));
    expect(me.pods.map((pod) => ({ name: pod.pod.name, role: pod.role }))).toEqual([
      { name: created.pod.name, role: "owner" },
    ]);
  });

  it("is still joined as a member by claiming any other name", async () => {
    const app = createApp({ db: { query: async () => ({ rows: [] }) }, store: createMemoryStore(), accounts });
    const created = await createPod(app, "Other_Name#Pod");
    const base = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const players = (await asJson<PlayerListResponse>(await app.request(`${base}/players`))).players;
    const other = players.find((player) => !player.creator);

    const claimed = await app.request(`${base}/players/${other!.id}/claim`, {
      method: "POST",
      headers: { ...asAda, "x-owner-key": created.ownerToken },
    });
    expect(claimed.status).toBe(200);
    const access = await asJson<AccessResponse>(await app.request(`${base}/access`, { headers: asAda }));
    expect(access.role).toBe("member");
  });
});
