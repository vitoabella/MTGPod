import { describe, expect, it } from "vitest";

import type { AdminResponse, AdministratorResponse, ApiError, MeResponse, SessionUser } from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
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
  };
}

function setup() {
  const site = createMemorySiteStore();
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store: createMemoryStore({ now: () => NOW }),
    site,
    accounts: fakeAccounts(),
    now: () => NOW,
  });
  return { app, site };
}

const as = (name: keyof typeof USERS) => ({ "x-test-user": name });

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
