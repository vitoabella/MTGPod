import { Hono } from "hono";

import type { PodTrophiesResponse } from "../../shared/api";
import { computePodTrophies, ensureTrophiesStarted } from "../trophies";
import { validateTrophySettingsInput } from "../validation";
import {
  callerFor,
  invalid,
  notFound,
  podForSlug,
  readJson,
  requirePodOwner,
  type RouteDeps,
} from "./support";

export function createTrophyRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/pods/:slug/trophies", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const body: PodTrophiesResponse = await computePodTrophies(store, pod, now());
    return c.json(body);
  });

  app.put("/pods/:slug/trophies/settings", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validateTrophySettingsInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const at = now();
    // Record what the pod's existing games earned under the settings so far.
    await ensureTrophiesStarted(store, pod, at);

    const updated = await store.setDisabledTrophies(pod.id, draft.value);
    if (!updated) return notFound(c);

    const body: PodTrophiesResponse = await computePodTrophies(store, updated, at);
    return c.json(body);
  });

  return app;
}
