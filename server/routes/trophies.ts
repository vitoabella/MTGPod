import { Hono } from "hono";

import type { PodTrophiesResponse } from "../../shared/api";
import { computePodTrophies } from "../trophies";
import { notFound, podForName, type RouteDeps } from "./support";

export function createTrophyRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/pods/:name/trophies", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const body: PodTrophiesResponse = await computePodTrophies(store, pod, now());
    return c.json(body);
  });

  return app;
}
