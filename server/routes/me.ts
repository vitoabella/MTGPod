import { Hono } from "hono";

import type { MeCharacterResponse, MeResponse, PodMembership, SessionUser } from "../../shared/api";
import { combineRecords, computePlayerOverview, recordOf } from "../../shared/stats";
import { validateUpdateMeInput } from "../validation";
import {
  accountCharactersFor,
  accountProgressFor,
  buildGameRecord,
  buildPlayerSummary,
  buildPodSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
} from "../views";
import { invalid, readJson, signInRequired, type RouteDeps } from "./support";

export function createMeRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  /** Everything the profile page shows about one signed-in account. */
  async function profileOf(user: SessionUser): Promise<MeResponse> {
    const memberships = await store.membershipsForUser(user.id);
    const claimed = await store.playersClaimedBy(user.id);
    const podIds = new Set([
      ...memberships.map((member) => member.podId),
      ...claimed.map((player) => player.podId),
    ]);
    const pods = await store.findPodsByIds([...podIds]);
    const profile = await store.findAccountProfile(user.id);
    // The account's own handle and experience, over every pod at once.
    const accountIgns = await deps.accounts.igns([user.id]);
    const accountExperience = await store.accountPoints([user.id]);

    const items: PodMembership[] = [];
    // Newest pod first, whether the account joined it or only claimed a name there.
    for (const pod of [...pods].sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())) {
      const membership = memberships.find((member) => member.podId === pod.id);
      const roster = await store.listPlayers(pod.id);
      const player = claimed.find((entry) => entry.podId === pod.id);
      // Only the pod where this account has a name has games of its own to count.
      const games = player ? await store.listGames(pod.id) : [];
      const cards = await commanderCards(deps.commanders, [
        ...commanderIdsInPlayers(roster),
        ...commanderIdsInGames(games),
      ]);
      const characters = await accountCharactersFor(store, roster);
      const progress = await accountProgressFor(store, deps.accounts, roster);

      const players = roster.map((entry) => buildPlayerSummary(entry, cards, characters, progress));
      const summary = player ? players.find((entry) => entry.id === player.id) : undefined;
      items.push({
        pod: await buildPodSummary(store, pod, now()),
        role: membership?.role ?? null,
        player: summary ?? null,
        players,
        // The record covers every season of this pod, like the player's page.
        record: summary
          ? recordOf(
              computePlayerOverview(
                summary,
                players,
                games.map((game) => buildGameRecord(game, cards)),
              ),
            )
          : null,
      });
    }

    return {
      user,
      ign: accountIgns.get(user.id) ?? null,
      experience: accountExperience.get(user.id) ?? 0,
      character: profile?.character ?? null,
      totals: combineRecords(items.flatMap((item) => (item.record ? [item.record] : []))),
      pods: items,
    };
  }

  app.get("/me", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const body = await profileOf(user);
    return c.json(body);
  });

  /** Sets the signed-in account's character. Nobody else may change it. */
  app.patch("/me", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const draft = validateUpdateMeInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    await store.setAccountCharacter(user.id, draft.value, now());
    const body: MeCharacterResponse = { character: draft.value };
    return c.json(body);
  });

  return app;
}
