import { Hono } from "hono";

import type { Db } from "../db";

/** What the health check looks at, and what it found. */
export type HealthFacts = {
  status: "ok" | "degraded";
  checks: {
    api: "ok";
    database: "ok" | "unreachable";
    ai: "configured" | "not configured";
  };
};

/** Asks the database for an answer, so a visit to the health check says whether the site is whole. */
export async function healthFacts(db: Db, aiConfigured: boolean): Promise<HealthFacts> {
  let database: "ok" | "unreachable" = "ok";
  try {
    await db.query("SELECT 1");
  } catch {
    database = "unreachable";
  }

  const degraded = database !== "ok";
  return {
    status: degraded ? "degraded" : "ok",
    checks: {
      api: "ok",
      database,
      ai: aiConfigured ? "configured" : "not configured",
    },
  };
}

export function createHealthRoutes({ db, aiConfigured }: { db: Db; aiConfigured: boolean }) {
  const app = new Hono();

  app.get("/health", async (c) => {
    const facts = await healthFacts(db, aiConfigured);
    return c.json(facts, facts.status === "degraded" ? 503 : 200);
  });

  return app;
}
