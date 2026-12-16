import { Hono } from "hono";

import type { LeaderboardResponse } from "../../shared/api";
import { computeLeaderboard } from "../trophies";
import { invalid, type RouteDeps } from "./support";

export function createLeaderboardRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/leaderboard", async (c) => {
    const raw = c.req.query("scope") ?? "all";
    if (raw !== "all" && raw !== "season") {
      return invalid(c, { scope: 'Use "all" or "season".' });
    }

    const body: LeaderboardResponse = await computeLeaderboard(store, raw, now());
    return c.json(body);
  });

  return app;
}
