import { Hono } from "hono";

import type { MePodsResponse, PodMembership } from "../../shared/api";
import { buildPlayerSummary, buildPodSummary, commanderCards } from "../views";
import { signInRequired, type RouteDeps } from "./support";

export function createMeRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  app.get("/me/pods", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const memberships = await store.membershipsForUser(user.id);
    const claimed = await store.playersClaimedBy(user.id);
    const podIds = new Set([
      ...memberships.map((member) => member.podId),
      ...claimed.map((player) => player.podId),
    ]);
    const pods = await store.findPodsByIds([...podIds]);
    const cards = await commanderCards(
      store,
      claimed
        .map((player) => player.commanderCardId)
        .filter((id): id is string => id !== null),
    );

    const items: PodMembership[] = [];
    // Newest pod first, whether the account joined it or only claimed a name there.
    for (const pod of [...pods].sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())) {
      const membership = memberships.find((member) => member.podId === pod.id);
      const player = claimed.find((entry) => entry.podId === pod.id);
      items.push({
        pod: await buildPodSummary(store, pod, now()),
        role: membership?.role ?? null,
        player: player ? buildPlayerSummary(player, cards) : null,
      });
    }

    const body: MePodsResponse = { pods: items };
    return c.json(body);
  });

  return app;
}
