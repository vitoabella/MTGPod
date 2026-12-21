import { Hono } from "hono";

import type {
  AccountIdCheckResponse,
  MeCardResponse,
  MeResponse,
  MyDecksResponse,
  MyIdentityResponse,
  MySettingsResponse,
  MyStatsResponse,
  PodMembership,
  SessionUser,
  UpdateIdentityResponse,
  UpdateMySettingsResponse,
} from "../../shared/api";
import { DEFAULT_PLAYER_CARD, LIMITS } from "../../shared/api";
import { accountIdFor, normalizeAccountId } from "../../shared/account-name";
import { combineRecords, computeAccountPerformance, computePlayerOverview, recordOf } from "../../shared/stats";
import {
  validateIdentityInput,
  validateSaveAccountDeckInput,
  validateSettingsInput,
  validateUpdateAccountDeckInput,
  validateUpdateMeInput,
} from "../validation";
import { accountSettingsOf, DeckConflictError } from "../store";
import { computePodTrophies } from "../trophies";
import {
  accountDecksFor,
  buildGameRecord,
  buildPodSummary,
  commanderCards,
  commanderIdsInGames,
  commanderIdsInPlayers,
  rosterSummaries,
} from "../views";
import {
  commanderFailure,
  fail,
  invalid,
  isUuid,
  notFound,
  readJson,
  signInRequired,
  unofferedFields,
  type RouteDeps,
} from "./support";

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
    const [accountExperience, accountTrophies, decks] = await Promise.all([
      store.accountPoints([user.id]),
      store.accountTrophyCounts([user.id]),
      accountDecksFor(store, deps.commanders, user.id),
    ]);

    const items: PodMembership[] = [];
    /** Every game the account sat down for, with the name it sat under, over every pod. */
    const played: { playerId: string; games: ReturnType<typeof buildGameRecord>[] }[] = [];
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
      const players = await rosterSummaries(store, deps.accounts, deps.commanders, pod.id, roster, cards);
      const summary = player ? players.find((entry) => entry.id === player.id) : undefined;
      const records = games.map((game) => buildGameRecord(game, cards));
      if (player) played.push({ playerId: player.id, games: records });
      items.push({
        pod: await buildPodSummary(store, pod, now()),
        role: membership?.role ?? null,
        player: summary ?? null,
        players,
        // The record covers every season of this pod, like the player's page.
        record: summary ? recordOf(computePlayerOverview(summary, players, records)) : null,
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
      performance: computeAccountPerformance(
        new Set(played.map((entry) => entry.playerId)),
        played.flatMap((entry) => entry.games),
      ),
      decks,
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
   * The signed-in account's decks, kept on its profile and offered in every
   * pod where it has a name. GET answers them; POST adds one. Nobody else may
   * read or change them.
   */
  app.get("/me/decks", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const body: MyDecksResponse = { decks: await accountDecksFor(store, deps.commanders, user.id) };
    return c.json(body);
  });

  app.post("/me/decks", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const draft = validateSaveAccountDeckInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const kept = await store.listAccountDecks(user.id);
    if (kept.length >= LIMITS.decksPerPlayer) {
      return invalid(c, {
        body: `You already keep ${LIMITS.decksPerPlayer} decks, the most one profile can. Remove one before adding another.`,
      });
    }

    try {
      await deps.commanders.resolve([draft.value.commanderCardId]);
    } catch (error) {
      const answer = commanderFailure(c, error, () => "commanderCardId");
      if (answer) return answer;
      throw error;
    }

    let deck;
    try {
      deck = await store.addAccountDeck({ userId: user.id, ...draft.value });
    } catch (error) {
      if (error instanceof DeckConflictError) {
        return fail(c, 409, "conflict", "You already keep a deck with that commander and nickname.");
      }
      throw error;
    }

    // The answer is the whole list as it now stands, in the order the profile shows it.
    await commanderCards(deps.commanders, [deck.commanderCardId]);
    const body: MyDecksResponse = { decks: await accountDecksFor(store, deps.commanders, user.id) };
    return c.json(body, 201);
  });

  /** Changes a deck's nickname and link; its commander is fixed once chosen. */
  app.patch("/me/decks/:deckId", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const deckId = c.req.param("deckId");
    if (!isUuid(deckId)) return notFound(c);

    const draft = validateUpdateAccountDeckInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    try {
      const deck = await store.updateAccountDeck(user.id, deckId, draft.value, now());
      if (!deck) return notFound(c);
    } catch (error) {
      if (error instanceof DeckConflictError) {
        return fail(c, 409, "conflict", "You already keep a deck with that commander and nickname.");
      }
      throw error;
    }

    const body: MyDecksResponse = { decks: await accountDecksFor(store, deps.commanders, user.id) };
    return c.json(body);
  });

  app.delete("/me/decks/:deckId", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const deckId = c.req.param("deckId");
    if (!isUuid(deckId)) return notFound(c);

    const removed = await store.deleteAccountDeck(user.id, deckId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  /**
   * The signed-in account's extended statistics: its record and performance
   * over every pod, and the trophies it earned in each pod.
   */
  app.get("/me/stats", async (c) => {
    const user = await deps.accounts.sessionUser(c.req.raw.headers);
    if (!user) return signInRequired(c);

    const profile = await profileOf(user);
    // The trophies the account's names earned, pod by pod, newest pod first.
    const claimed = await store.playersClaimedBy(user.id);
    const pods = (await store.findPodsByIds(claimed.map((player) => player.podId))).sort(
      (first, second) => second.createdAt.getTime() - first.createdAt.getTime(),
    );
    const trophies: MyStatsResponse["trophies"] = [];
    for (const pod of pods) {
      const names = claimed.filter((player) => player.podId === pod.id).map((player) => player.id);
      const earned = (await computePodTrophies(store, pod, now())).awards.filter(
        (award) => award.owner === "player" && award.playerId !== null && names.includes(award.playerId),
      );
      if (earned.length > 0) trophies.push({ podName: pod.name, awards: earned });
    }

    const body: MyStatsResponse = {
      totals: profile.totals,
      performance: profile.performance,
      trophies,
    };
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
