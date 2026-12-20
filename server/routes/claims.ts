import { Hono } from "hono";
import type { Context } from "hono";

import {
  CLAIM_TOKEN_HEADER,
  type ClaimLinkResponse,
  type ClaimStatusResponse,
  type PlayerResponse,
} from "../../shared/api";
import { claimLinkOpen } from "../../shared/claim-link";
import { claimTokenMatches, generateClaimToken, hashClaimToken } from "../claim-token";
import type { StoredPlayer } from "../store";
import { validateLinkAccountIdInput } from "../validation";
import {
  commanderCards,
  commanderIdsInPlayers,
  playerSummary,
} from "../views";
import {
  callerFor,
  conflict,
  fail,
  invalid,
  invalidClaimLink,
  isUuid,
  notAllowed,
  notFound,
  notOwner,
  podForName,
  readJson,
  requirePodOwner,
  signInRequired,
  type RouteDeps,
} from "./support";

function claimTokenFrom(c: Context): string | null {
  const value = c.req.header(CLAIM_TOKEN_HEADER);
  if (typeof value !== "string") return null;
  const token = value.trim();
  return token.length === 0 ? null : token;
}

/** True when the token is the name's personal link and the link is still within its minutes. */
function hasValidClaimToken(player: StoredPlayer, token: string | null, now: Date): boolean {
  return (
    token !== null &&
    player.claimTokenHash !== null &&
    claimLinkOpen(player.claimTokenCreatedAt, now) &&
    claimTokenMatches(token, player.claimTokenHash)
  );
}

export function createClaimRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  async function summaryOf(player: StoredPlayer) {
    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers([player]));
    return playerSummary(deps.store, deps.accounts, deps.commanders, player.podId, player, cards);
  }

  app.get("/pods/:name/players/:playerId/claim", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    if (!hasValidClaimToken(player, claimTokenFrom(c), now())) return invalidClaimLink(c);

    const caller = await callerFor(c, pod, deps);
    const body: ClaimStatusResponse = {
      player: await summaryOf(player),
      claimed: player.accountId !== null,
      claimedByYou: player.accountId !== null && player.accountId === caller.user?.id,
    };
    return c.json(body);
  });

  /**
   * Claims the name for the signed-in visitor. A personal link's token names
   * the one account its maker meant; a pod's key, sent in the owner header in
   * its place, lets anyone the creator invited claim a name that is still
   * open. The creator's own name, marked when the pod was made, is left for
   * the creator: only the owner key or an owner account may claim it, unless
   * a personal link hands it to someone else.
   */
  app.post("/pods/:name/players/:playerId/claim", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    if (!caller.user) return signInRequired(c);
    const byPersonalLink = hasValidClaimToken(player, claimTokenFrom(c), now());
    if (!byPersonalLink) {
      if (!caller.keyValid && caller.role === null) {
        // No personal link, and neither a key of the pod nor a place in it.
        return caller.keyPresent ? notOwner(c) : invalidClaimLink(c);
      }
      if (player.isCreator && !(caller.ownerKeyValid || caller.role === "owner")) {
        return notAllowed(c, "This name is the pod creator's own. Only the creator can claim it.");
      }
    }

    if (player.accountId !== null) {
      if (player.accountId === caller.user.id) {
        // Already this account's name: nothing to do.
        const body: PlayerResponse = { player: await summaryOf(player) };
        return c.json(body);
      }
      return conflict(c, "This name has already been claimed by another account.");
    }

    const otherName = await store.playerByAccount(pod.id, caller.user.id);
    if (otherName) {
      return conflict(c, "Your account has already claimed another name in this pod.");
    }

    const claimed = await store.claimPlayer(pod.id, playerId, caller.user.id, now());
    if (!claimed) return notFound(c);

    const body: PlayerResponse = { player: await summaryOf(claimed) };
    return c.json(body);
  });

  /**
   * Links a roster name to an account by the account's ID, instead of by a
   * personal link. It does what a personal link does when it is used: the name
   * becomes claimed by that account, and the account joins the pod as a member.
   * Owner only.
   */
  app.post("/pods/:name/players/:playerId/link", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const draft = validateLinkAccountIdInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const user = await deps.accounts.userByAccountId(draft.value);
    if (!user) {
      return fail(c, 404, "not_found", "No account has that ID yet.", {
        accountId: "No account has that ID yet.",
      });
    }

    if (player.accountId !== null) {
      if (player.accountId === user.id) {
        // Already this account's name: nothing to do.
        const body: PlayerResponse = { player: await summaryOf(player) };
        return c.json(body);
      }
      return conflict(c, "This name has already been claimed by another account.");
    }

    const otherName = await store.playerByAccount(pod.id, user.id);
    if (otherName) {
      return conflict(c, "That account has already claimed another name in this pod.");
    }

    const claimed = await store.claimPlayer(pod.id, playerId, user.id, now());
    if (!claimed) return notFound(c);

    const body: PlayerResponse = { player: await summaryOf(claimed) };
    return c.json(body);
  });

  app.post("/pods/:name/players/:playerId/claim-link", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const claimToken = generateClaimToken();
    const updated = await store.createClaimLink(
      pod.id,
      playerId,
      hashClaimToken(claimToken),
      now(),
    );
    if (!updated) return notFound(c);

    // The token is shown once, only in this response.
    const body: ClaimLinkResponse = { player: await summaryOf(updated), claimToken };
    return c.json(body);
  });

  app.delete("/pods/:name/players/:playerId/claim-link", async (c) => {
    const pod = await podForName(store, c.req.param("name"));
    if (!pod) return notFound(c);
    const denied = requirePodOwner(c, await callerFor(c, pod, deps));
    if (denied) return denied;

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const unlinked = await store.unlinkPlayer(pod.id, playerId);
    if (!unlinked) return notFound(c);

    return c.body(null, 204);
  });

  return app;
}
