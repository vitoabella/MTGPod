import { Hono } from "hono";

import type { PodTrophiesResponse } from "../../shared/api";
import { computePodTrophies } from "../trophies";
import { notFound, podForSlug, type RouteDeps } from "./support";

export function createTrophyRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/pods/:slug/trophies", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const body: PodTrophiesResponse = await computePodTrophies(store, pod, now());
    return c.json(body);
  });

  return app;
}
