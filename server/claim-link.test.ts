import { describe, expect, it } from "vitest";

import type { AccountIdentity, ApiError, ClaimLinkResponse, CreatePodResponse, PlayerListResponse } from "../shared/api";
import { CLAIM_TOKEN_HEADER } from "../shared/api";
import { CLAIM_LINK_MINUTES, claimLinkOpen } from "../shared/claim-link";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { createMemoryStore } from "./store-memory";

const ADA = { id: "user-ada", email: "ada@example.com", name: "Ada" };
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
const MINUTE_MS = 60_000;

describe("a personal link", () => {
  it("works for five minutes and not a moment more", () => {
    const made = new Date(2026, 11, 20, 12, 0, 0);
    expect(CLAIM_LINK_MINUTES).toBe(5);
    expect(claimLinkOpen(made, made)).toBe(true);
    expect(claimLinkOpen(made, new Date(made.getTime() + 5 * MINUTE_MS - 1))).toBe(true);
    expect(claimLinkOpen(made, new Date(made.getTime() + 5 * MINUTE_MS))).toBe(false);
    // A name whose link was used, or that never had one, has no open link.
    expect(claimLinkOpen(null, made)).toBe(false);
  });

  it("lets its account claim the name within its minutes, and nobody after them", async () => {
    const start = new Date(2026, 11, 20, 12, 0, 0);
    let clock = start;
    const app = createApp({
      db: { query: async () => ({ rows: [] }) },
      store: createMemoryStore({ now: () => clock }),
      accounts,
      now: () => clock,
    });

    const created = await asJson<CreatePodResponse>(
      await app.request("/api/pods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Claim_Check#Pod",
          tagline: null,
          isPrivate: false,
          players: [{ name: "Check Player", commanderCardId: null }],
        }),
      }),
    );
    const base = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const player = (await asJson<PlayerListResponse>(await app.request(`${base}/players`))).players[0];
    expect(player).toBeDefined();

    const made = await app.request(`${base}/players/${player!.id}/claim-link`, {
      method: "POST",
      headers: { "x-owner-key": created.ownerToken },
    });
    const { claimToken } = await asJson<ClaimLinkResponse>(made);
    const claim = () =>
      app.request(`${base}/players/${player!.id}/claim`, {
        method: "POST",
        headers: { "x-test-user": "ada", [CLAIM_TOKEN_HEADER]: claimToken },
      });

    // A second pod, whose link is made at the same moment and left unused until it is too late.
    const second = await asJson<CreatePodResponse>(
      await app.request("/api/pods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Late_Check#Pod",
          tagline: null,
          isPrivate: false,
          players: [{ name: "Late Player", commanderCardId: null }],
        }),
      }),
    );
    const lateBase = `/api/pods/${encodeURIComponent(second.pod.name)}`;
    const latePlayer = (await asJson<PlayerListResponse>(await app.request(`${lateBase}/players`))).players[0];
    const lateMade = await asJson<ClaimLinkResponse>(
      await app.request(`${lateBase}/players/${latePlayer!.id}/claim-link`, {
        method: "POST",
        headers: { "x-owner-key": second.ownerToken },
      }),
    );

    // Four minutes later the link still works.
    clock = new Date(start.getTime() + 4 * MINUTE_MS);
    const status = await app.request(`${base}/players/${player!.id}/claim`, { headers: { [CLAIM_TOKEN_HEADER]: claimToken } });
    expect(status.status).toBe(200);
    const within = await claim();
    expect(within.status).toBe(200);

    // The other pod's link was made at the same moment. Six minutes later it has stopped working.
    clock = new Date(start.getTime() + (CLAIM_LINK_MINUTES + 1) * MINUTE_MS);
    const late = await app.request(`${lateBase}/players/${latePlayer!.id}/claim`, {
      method: "POST",
      headers: { "x-test-user": "ada", [CLAIM_TOKEN_HEADER]: lateMade.claimToken },
    });
    expect(late.status).toBe(403);
    expect((await asJson<ApiError>(late)).code).toBe("invalid_claim_link");
    const lateStatus = await app.request(`${lateBase}/players/${latePlayer!.id}/claim`, {
      headers: { [CLAIM_TOKEN_HEADER]: lateMade.claimToken },
    });
    expect(lateStatus.status).toBe(403);
  });
});
