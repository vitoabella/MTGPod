import { Hono } from "hono";

import type {
  AccountIdCheckResponse,
  MeCardResponse,
  MeResponse,
  MyIdentityResponse,
  MySettingsResponse,
  PodMembership,
  SessionUser,
  UpdateIdentityResponse,
  UpdateMySettingsResponse,
} from "../../shared/api";
import { DEFAULT_PLAYER_CARD } from "../../shared/api";
import { accountIdFor, normalizeAccountId } from "../../shared/account-name";
import { combineRecords, computePlayerOverview, recordOf } from "../../shared/stats";
import { validateIdentityInput, validateSettingsInput, validateUpdateMeInput } from "../validation";
import { accountSettingsOf } from "../store";
import {
  accountCardsFor,
  accountProgressFor,
  buildGameRecord,
  buildPlayerSummary,
  buildPodSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
} from "../views";
import { fail, invalid, readJson, signInRequired, unofferedFields, type RouteDeps } from "./support";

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
    const savedCard = await store.findAccountCard(user.id);
    // The account's own names and experience, over every pod at once.
    const identity = await deps.accounts.identity(user.id);
    const [accountExperience, accountTrophies] = await Promise.all([
      store.accountPoints([user.id]),
      store.accountTrophyCounts([user.id]),
    ]);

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
      const savedCards = await accountCardsFor(store, roster);
      const progress = await accountProgressFor(store, deps.accounts, roster);
      const firstPlayedOn = await store.firstPlayedOnByPlayer(pod.id);

      const players = roster.map((entry) => buildPlayerSummary(entry, cards, savedCards, progress, firstPlayedOn));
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
        hiddenFromBoard: pod.hiddenFromLeaderboard,
      });
    }

    return {
      // The identity reads the display name from the account table, so the
      // profile never shows an older name from a session cookie.
      user: identity ? { ...user, name: identity.displayName } : user,
      identity,
      experience: accountExperience.get(user.id) ?? 0,
      // Until the account saves a card, the default one stands for it.
      card: savedCard?.card ?? DEFAULT_PLAYER_CARD,
      trophies: accountTrophies.get(user.id) ?? 0,
      totals: combineRecords(items.flatMap((item) => (item.record ? [item.record] : []))),
      pods: items,
      siteAdmin: await deps.site.isAdministrator(user.id),
    };
  }

  app.get("/me", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const body = await profileOf(user);
    return c.json(body);
  });

  /** Saves the signed-in account's player card. Nobody else may change it. */
  app.patch("/me", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const draft = validateUpdateMeInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    // A part the administrator switched off is kept on a card that has it, but not chosen anew.
    const saved = (await store.findAccountCard(user.id))?.card ?? DEFAULT_PLAYER_CARD;
    const next = draft.value;
    if (next.body !== saved.body || next.hair !== saved.hair || next.skin !== saved.skin || next.art !== saved.art) {
      const unoffered = unofferedFields(await deps.site.switches(), [
        { list: "bodies", singular: "body", value: next.body, current: saved.body, field: "card.body" },
        { list: "hairs", singular: "hair style", value: next.hair, current: saved.hair, field: "card.hair" },
        { list: "skins", singular: "skin", value: next.skin, current: saved.skin, field: "card.skin" },
        { list: "places", singular: "place", value: next.art, current: saved.art, field: "card.art" },
      ]);
      if (unoffered) return invalid(c, unoffered);
    }

    await store.setAccountCard(user.id, draft.value, now());
    const body: MeCardResponse = { card: draft.value };
    return c.json(body);
  });

  /**
   * The signed-in account's names. GET answers whether it still has to choose
   * them; PATCH changes the display name and hashtag name together.
   */
  app.get("/me/identity", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const body: MyIdentityResponse = { identity: await deps.accounts.identity(user.id) };
    return c.json(body);
  });

  app.patch("/me/identity", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const draft = validateIdentityInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const result = await deps.accounts.rename(
      user.id,
      draft.value.displayName,
      draft.value.hashtag,
      c.req.raw.headers,
    );
    if (!result.ok) {
      return fail(
        c,
        409,
        "conflict",
        "That account ID is taken. Try another.",
        { hashtag: "That account ID is taken. Try another." },
      );
    }

    // The display name was saved through the sign-in service, which refreshed
    // its session cookie; the browser keeps it so the header reads the new name.
    result.headers.forEach((value, key) => c.header(key, value, { append: true }));

    const body: UpdateIdentityResponse = {
      identity: result.identity,
      user: { ...user, name: result.identity.displayName },
    };
    return c.json(body);
  });

  /**
   * The signed-in account's settings. GET answers them as they stand, with
   * the default for any the account has not changed; PATCH changes them,
   * all together.
   */
  app.get("/me/settings", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const body: MySettingsResponse = {
      settings: accountSettingsOf(await store.findAccountSettings(user.id)),
    };
    return c.json(body);
  });

  app.patch("/me/settings", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const draft = validateSettingsInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const saved = await store.setAccountSettings(user.id, draft.value, now());
    const body: UpdateMySettingsResponse = { settings: accountSettingsOf(saved) };
    return c.json(body);
  });

  /**
   * Whether an ID is still free, asked by the sign-up form as the visitor
   * types. Public: it answers only about the ID, never about an account.
   */
  app.get("/account-id", async (c) => {
    const displayName = (c.req.query("displayName") ?? "").trim();
    const hashtag = (c.req.query("hashtag") ?? "").trim();
    const available =
      displayName.length > 0 &&
      hashtag.length > 0 &&
      !(await deps.accounts.accountIdTaken(normalizeAccountId(accountIdFor(displayName, hashtag))));

    const body: AccountIdCheckResponse = {
      accountId: accountIdFor(displayName, hashtag),
      available,
    };
    return c.json(body);
  });

  return app;
}
