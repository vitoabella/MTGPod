import { Hono } from "hono";

import type {
  AccessResponse,
  MemberListResponse,
  MemberResponse,
  PodMember,
  PlayerSummary,
} from "../../shared/api";
import type { StoredMember } from "../store";
import {
  accountCardsFor,
  accountProgressFor,
  buildPlayerSummary,
  commanderCards,
  commanderIdsInPlayers,
} from "../views";
import { validateAddMemberInput, validateMemberRoleInput } from "../validation";
import {
  accessFor,
  callerFor,
  conflict,
  fail,
  invalid,
  notAllowed,
  notFound,
  podForSlug,
  readJson,
  requireOwnerKey,
  requirePodOwner,
  signInRequired,
  type RouteDeps,
} from "./support";

export function createMemberRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store } = deps;

  async function memberView(member: StoredMember): Promise<PodMember> {
    const profile = (await deps.accounts.profiles([member.userId])).get(member.userId);
    const identity = (await deps.accounts.identities([member.userId])).get(member.userId);
    const player = await store.playerByAccount(member.podId, member.userId);

    let summary: PlayerSummary | null = null;
    if (player) {
      const cards = await commanderCards(deps.commanders, commanderIdsInPlayers([player]));
      const savedCards = await accountCardsFor(store, [player]);
      const progress = await accountProgressFor(store, deps.accounts, [player]);
      summary = buildPlayerSummary(player, cards, savedCards, progress);
    }

    return {
      userId: member.userId,
      email: profile?.email ?? "",
      name: profile?.name ?? "",
      accountId: identity?.accountId ?? null,
      role: member.role,
      player: summary,
      since: member.createdAt.toISOString(),
    };
  }

  app.post("/pods/:slug/owner", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    // This route needs the key itself, not only an owner role.
    const denied = requireOwnerKey(c, pod);
    if (denied) return denied;

    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    await store.upsertMember(pod.id, user.id, "owner");

    const caller = await callerFor(c, pod, deps);
    const body: AccessResponse = accessFor(pod, caller);
    return c.json(body);
  });

  app.get("/pods/:slug/members", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const members = await store.listMembers(pod.id);
    const body: MemberListResponse = {
      members: await Promise.all(members.map((member) => memberView(member))),
    };
    return c.json(body);
  });

  app.post("/pods/:slug/members", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const draft = validateAddMemberInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const user = await deps.accounts.userByEmail(draft.value.email);
    if (!user) {
      return fail(c, 404, "not_found", "No account uses that email.", {
        email: "No account signed up with this email.",
      });
    }

    if (await store.findMember(pod.id, user.id)) {
      return conflict(c, "This account is already a member of the pod.");
    }

    const member = await store.addMember(pod.id, user.id, draft.value.role);
    if (!member) return conflict(c, "This account is already a member of the pod.");

    const body: MemberResponse = { member: await memberView(member) };
    return c.json(body, 201);
  });

  app.put("/pods/:slug/members/:userId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const caller = await callerFor(c, pod, deps);
    const denied = requirePodOwner(c, caller);
    if (denied) return denied;

    const userId = c.req.param("userId");
    const target = await store.findMember(pod.id, userId);
    if (!target) return notFound(c);

    if (caller.user !== null && caller.user.id === userId) {
      return notAllowed(c, "You can't change your own role.");
    }

    const draft = validateMemberRoleInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const updated = await store.updateMemberRole(pod.id, userId, draft.value);
    if (!updated) return notFound(c);

    return c.json({ member: await memberView(updated) });
  });

  app.delete("/pods/:slug/members/:userId", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);
    const caller = await callerFor(c, pod, deps);
    const denied = requirePodOwner(c, caller);
    if (denied) return denied;

    const userId = c.req.param("userId");
    if (caller.user !== null && caller.user.id === userId) {
      return notAllowed(c, "You can't remove yourself.");
    }

    const target = await store.findMember(pod.id, userId);
    if (!target) return notFound(c);
    if (target.role === "owner") {
      return conflict(c, "This member is an owner. Demote them first.");
    }

    const removed = await store.removeMember(pod.id, userId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  return app;
}
