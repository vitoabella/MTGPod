import { Hono } from "hono";

import type { LeaderboardResponse } from "../../shared/api";
import { computeLeaderboard } from "../trophies";
import { invalid, seasonFromQuery, type RouteDeps } from "./support";

export function createLeaderboardRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/leaderboard", async (c) => {
    const raw = c.req.query("scope") ?? "all";
    if (raw !== "all" && raw !== "season") {
      return invalid(c, { scope: 'Use "all" or "season".' });
    }

    // A seasonal board may be asked for a season other than the one running now.
    let seasonId: string | null = null;
    const rawSeason = c.req.query("season");
    if (rawSeason !== undefined && rawSeason !== "") {
      const season = seasonFromQuery(rawSeason, now());
      if (!season.ok) return invalid(c, season.fields);
      seasonId = season.season.id;
    }

    const body: LeaderboardResponse = await computeLeaderboard(store, raw, now(), seasonId);
    return c.json(body);
  });

  return app;
}
