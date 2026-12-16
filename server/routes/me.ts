import { Hono } from "hono";

import type { MePodsResponse, PodMembership, PodRole } from "../../shared/api";
import { buildPlayerSummary, buildPodSummary, commanderCards } from "../views";
import { signInRequired, type RouteDeps } from "./support";

/** A pod this account has only claimed a name in has no membership role. */
type MembershipItem = Omit<PodMembership, "role"> & { role: PodRole | null };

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

    const items: MembershipItem[] = [];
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

    // shared/api.ts types `role` as PodRole, but a claimed-only pod has no role.
    const body = { pods: items } as unknown as MePodsResponse;
    return c.json(body);
  });

  return app;
}
