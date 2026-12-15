import { Hono } from "hono";

import type { Db } from "../db";

export function createHealthRoutes({ db, aiConfigured }: { db: Db; aiConfigured: boolean }) {
  const app = new Hono();

  app.get("/health", async (c) => {
    let database = "ok";
    try {
      await db.query("SELECT 1");
    } catch {
      database = "unreachable";
    }

    const degraded = database !== "ok";
    return c.json(
      {
        status: degraded ? "degraded" : "ok",
        checks: {
          api: "ok",
          database,
          ai: aiConfigured ? "configured" : "not configured",
        },
      },
      degraded ? 503 : 200,
    );
  });

  return app;
}
