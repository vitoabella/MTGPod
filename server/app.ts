import { Hono, type Context, type Next } from "hono";

import { createAiRoutes, type GenerateText } from "./routes/ai";
import { createAdminPodRoutes, createAdminRoutes } from "./routes/admin";
import { createClaimRoutes } from "./routes/claims";
import { createCommanderRoutes } from "./routes/commanders";
import { createGameRoutes } from "./routes/games";
import { createHealthRoutes } from "./routes/health";
import { createLeaderboardRoutes } from "./routes/leaderboard";
import { createMeRoutes } from "./routes/me";
import { createMemberRoutes } from "./routes/members";
import { createPlayerRoutes } from "./routes/players";
import { createPodRoutes } from "./routes/pods";
import { createPublicProfileRoutes } from "./routes/profiles";
import { createSiteRoutes } from "./routes/site";
import { createTrophyRoutes } from "./routes/trophies";
import { archivedRefusal, podForName } from "./routes/support";
import { anonymousAccounts, type Accounts } from "./accounts";
import { createCommanderResolver } from "./commanders";
import type { Db } from "./db";
import { createUnavailableScryfallClient, type ScryfallClient } from "./scryfall";
import type { Store } from "./store";
import { createMemorySiteStore, type SiteStore } from "./site-store";
import { createRequestRecord, type RequestRecord } from "./record";

export interface AppDeps {
  db: Db;
  /** Storage for pods, players, games, members and the commander cache. Omitted in tests without a database. */
  store?: Store;
  /** What the whole site shares: its administrators and its settings. Omitted in tests, which start with nothing set. */
  site?: SiteStore;
  /** The record of requests and errors. Omitted in tests, which get a fresh one. */
  record?: RequestRecord;
  /** Scryfall access. Tests pass a fake so they never touch the network. */
  scryfall?: ScryfallClient;
  /** Signed-in visitors and their profiles. Tests pass a fake. */
  accounts?: Accounts;
  /** The clock, so tests can pin "today" and the current season. */
  now?: () => Date;
  /** Better Auth instance. Omitted in tests. */
  auth?: { handler: (request: Request) => Promise<Response> };
  /** Calls the model. Omitted when no API key is configured. */
  generateText?: GenerateText;
  aiConfigured?: boolean;
  /** True when Google sign-in is connected. Omitted in tests, where it is off. */
  googleSignIn?: boolean;
}

export function createApp({
  db,
  store,
  site = createMemorySiteStore(),
  record = createRequestRecord(),
  scryfall,
  accounts = anonymousAccounts,
  now = () => new Date(),
  auth,
  generateText,
  aiConfigured = false,
  googleSignIn = false,
}: AppDeps) {
  const app = new Hono();

  // Every request to the API is noted once it is answered, whatever answers it.
  app.use("/api/*", record.middleware);

  // An error no route caught is answered in the API's usual shape, kept in the
  // record for the administrator and printed to the server's own log.
  app.onError((error, c) => {
    record.fail(c, error);
    // The path is passed as a value, never as the format, so it cannot alter the log line.
    console.error("[api] A request failed:", c.req.method, c.req.path, error);
    return c.json({ error: "The server failed on that request. Try again.", code: "server_error" }, 500);
  });

  app.route("/api", createHealthRoutes({ db, aiConfigured }));
  app.route("/api", createSiteRoutes({ site, googleSignIn }));
  app.route("/api/ai", createAiRoutes({ generateText }));

  if (store) {
    const client = scryfall ?? createUnavailableScryfallClient();
    const deps = {
      store,
      commanders: createCommanderResolver(store, client),
      accounts,
      now,
      site,
      db,
      aiConfigured,
      record,
    };

    /**
     * The gate in front of every route that changes a pod. A pod an owner has
     * asked to delete is archived: it stays open to be read, but no change to
     * it goes through until an owner cancels, and none after it is deleted.
     * Asking and cancelling are the two changes the gate lets through.
     */
    const archivedGate = async (c: Context, next: Next) => {
      if (c.req.method === "GET" || c.req.method === "HEAD" || c.req.method === "OPTIONS") return next();
      if (c.req.path.endsWith("/deletion")) return next();
      const pod = await podForName(store, c.req.param("name") ?? "");
      if (pod) {
        const refused = archivedRefusal(c, pod, now());
        if (refused) return refused;
      }
      return next();
    };
    app.use("/api/pods/:name", archivedGate);
    app.use("/api/pods/:name/*", archivedGate);

    app.route("/api", createPodRoutes(deps));
    app.route("/api", createPlayerRoutes(deps));
    app.route("/api", createGameRoutes(deps));
    app.route("/api", createCommanderRoutes(deps));
    app.route("/api", createClaimRoutes(deps));
    app.route("/api", createMemberRoutes(deps));
    app.route("/api", createMeRoutes(deps));
    app.route("/api", createPublicProfileRoutes(deps));
    app.route("/api", createTrophyRoutes(deps));
    app.route("/api", createLeaderboardRoutes(deps));
    app.route("/api", createAdminRoutes(deps));
    app.route("/api", createAdminPodRoutes(deps));
  }

  if (auth) {
    // Better Auth speaks the same Request/Response types as Hono, so it mounts directly.
    app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  }

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  return app;
}
