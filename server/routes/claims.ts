import { Hono } from "hono";
import type { Context } from "hono";

import {
  CLAIM_TOKEN_HEADER,
  type ClaimLinkResponse,
  type ClaimStatusResponse,
  type PlayerResponse,
} from "../../shared/api";
import { claimTokenMatches, generateClaimToken, hashClaimToken } from "../claim-token";
import type { StoredPlayer } from "../store";
import { buildPlayerSummary, commanderCards, commanderIdsInPlayers } from "../views";
import {
  callerFor,
  conflict,
  invalidClaimLink,
  isUuid,
  notFound,
  podForSlug,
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

function hasValidClaimToken(player: StoredPlayer, token: string | null): boolean {
  return (
    token !== null &&
    player.claimTokenHash !== null &&
    claimTokenMatches(token, player.claimTokenHash)
  );
}

export function createClaimRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { store, now } = deps;

  async function summaryOf(player: StoredPlayer) {
    const cards = await commanderCards(deps.commanders, commanderIdsInPlayers([player]));
    return buildPlayerSummary(player, cards);
  }

  app.get("/pods/:slug/players/:playerId/claim", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    if (!hasValidClaimToken(player, claimTokenFrom(c))) return invalidClaimLink(c);

    const caller = await callerFor(c, pod, deps);
    const body: ClaimStatusResponse = {
      player: await summaryOf(player),
      claimed: player.accountId !== null,
      claimedByYou: player.accountId !== null && player.accountId === caller.user?.id,
    };
    return c.json(body);
  });

  app.post("/pods/:slug/players/:playerId/claim", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const playerId = c.req.param("playerId");
    if (!isUuid(playerId)) return notFound(c);
    const player = await store.findPlayer(pod.id, playerId);
    if (!player) return notFound(c);

    const caller = await callerFor(c, pod, deps);
    if (!caller.user) return signInRequired(c);
    if (!hasValidClaimToken(player, claimTokenFrom(c))) return invalidClaimLink(c);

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

  app.post("/pods/:slug/players/:playerId/claim-link", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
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

  app.delete("/pods/:slug/players/:playerId/claim-link", async (c) => {
    const pod = await podForSlug(store, c.req.param("slug"));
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
