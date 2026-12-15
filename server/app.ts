import { Hono } from "hono";

import { createAiRoutes, type GenerateText } from "./routes/ai";
import { createHealthRoutes } from "./routes/health";
import type { Db } from "./db";

export interface AppDeps {
  db: Db;
  /** Better Auth instance. Omitted in tests. */
  auth?: { handler: (request: Request) => Promise<Response> };
  /** Calls the model. Omitted when no API key is configured. */
  generateText?: GenerateText;
  aiConfigured?: boolean;
}

export function createApp({ db, auth, generateText, aiConfigured = false }: AppDeps) {
  const app = new Hono();

  app.route("/api", createHealthRoutes({ db, aiConfigured }));
  app.route("/api/ai", createAiRoutes({ generateText }));

  if (auth) {
    // Better Auth speaks the same Request/Response types as Hono, so it mounts directly.
    app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  }

  app.notFound((c) => c.json({ error: "Not found" }, 404));
  return app;
}
