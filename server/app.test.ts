import { describe, expect, it } from "vitest";

import { createApp } from "./app";

const workingDb = { query: async () => ({ rows: [] }) };
const brokenDb = { query: async () => Promise.reject(new Error("connection refused")) };
const fakeAuth = { handler: async () => new Response("auth: ok") };

describe("createApp", () => {
  it("reports ok when the database answers", async () => {
    const app = createApp({ db: workingDb, aiConfigured: true });

    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      checks: { api: "ok", database: "ok", ai: "configured" },
    });
  });

  it("reports degraded when the database is unreachable", async () => {
    const app = createApp({ db: brokenDb });

    const response = await app.request("/api/health");

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: "degraded", checks: { database: "unreachable" } });
  });

  it("mounts auth routes when an auth instance is given", async () => {
    const app = createApp({ db: workingDb, auth: fakeAuth });

    const response = await app.request("/api/auth/get-session");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("auth: ok");
  });

  it("answers 503 from the AI route when no model is configured", async () => {
    const app = createApp({ db: workingDb });

    const response = await app.request("/api/ai/ping", { method: "POST", body: "{}" });

    expect(response.status).toBe(503);
  });

  it("returns the model's text from the AI route", async () => {
    const app = createApp({ db: workingDb, generateText: async (prompt) => `echo: ${prompt}` });

    const response = await app.request("/api/ai/ping", {
      method: "POST",
      body: JSON.stringify({ prompt: "hello" }),
    });

    expect(await response.json()).toEqual({ text: "echo: hello" });
  });

  it("returns 404 for unknown API routes", async () => {
    const app = createApp({ db: workingDb });

    const response = await app.request("/api/nothing-here");

    expect(response.status).toBe(404);
  });

  it("says whether Google sign-in is connected", async () => {
    const off = createApp({ db: workingDb });
    const on = createApp({ db: workingDb, googleSignIn: true });

    expect(((await (await off.request("/api/site")).json()) as { googleSignIn: boolean }).googleSignIn).toBe(false);
    expect(((await (await on.request("/api/site")).json()) as { googleSignIn: boolean }).googleSignIn).toBe(true);
  });
});
