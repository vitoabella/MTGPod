import { describe, expect, it, vi } from "vitest";

import type {
  AccessResponse,
  AdminFontResponse,
  AdminPictureResponse,
  AdminPixelIconResponse,
  AdminPodResponse,
  AdminPodsResponse,
  AdminResponse,
  AdminSeasonResponse,
  AdminSiteResponse,
  AdministratorResponse,
  ApiError,
  CreatePodResponse,
  LeaderboardResponse,
  MeResponse,
  PlayerListResponse,
  PodResponse,
  PodTrophiesResponse,
  SaveGameResponse,
  SessionUser,
  SiteResponse,
} from "../shared/api";
import { DEFAULT_PLAYER_CARD, LIMITS } from "../shared/api";
import { NO_SITE_SWITCHES } from "../shared/site";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { hashOwnerKey } from "./owner-key";
import { createRequestRecord } from "./record";
import { createMemorySiteStore } from "./site-store";
import { createMemoryStore } from "./store-memory";

const NOW = new Date(2027, 11, 16, 12, 0, 0);

const USERS = {
  vito: { id: "user-vito", email: "vito@example.com", name: "Vito" },
  sam: { id: "user-sam", email: "sam@example.com", name: "Sam" },
  ada: { id: "user-ada", email: "ada@example.com", name: "Ada" },
} satisfies Record<string, SessionUser>;

/** Reads a test-only header, so the tests never touch the sign-in service or a database. */
function fakeAccounts(): Accounts {
  const users = () => Object.values(USERS);
  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      return name ? ((USERS as Record<string, SessionUser>)[name] ?? null) : null;
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(users().filter((user) => wanted.has(user.id)).map((user) => [user.id, user]));
    },
    async userByEmail(email) {
      return users().find((user) => user.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
    },
    async userByAccountId() {
      return null;
    },
    async identities() {
      return new Map();
    },
    async identity() {
      return null;
    },
    async accountIdTaken() {
      return false;
    },
    async rename() {
      return { ok: false, taken: true };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return Object.keys(USERS).length;
    },
  };
}

function setup() {
  const site = createMemorySiteStore();
  const store = createMemoryStore({ now: () => NOW });
  const record = createRequestRecord(NOW);
  // The app's clock starts at a fixed moment, and a test may move it on.
  let clock = NOW;
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    site,
    record,
    accounts: fakeAccounts(),
    now: () => clock,
  });
  const advance = (milliseconds: number) => {
    clock = new Date(clock.getTime() + milliseconds);
  };
  return { app, site, store, record, advance };
}

const as = (name: keyof typeof USERS) => ({ "x-test-user": name });

/** A game of `playedOn` at which every named player sat down; the first of them won. */
function gameAt(playedOn: string, playerIds: string[]) {
  return {
    playedOn,
    winnerId: playerIds[0]!,
    howWon: null,
    notes: null,
    oneSidedness: 3,
    turnCount: 8,
    bracket: 3,
    table: playerIds.map((playerId, position) => ({
      playerId,
      commanderCardId: null,
      turnOneSolRing: false,
      position,
    })),
  };
}

async function errorBody(response: Response): Promise<ApiError> {
  return (await response.json()) as ApiError;
}

function post(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("the administrator's gate", () => {
  it("asks a visitor who is not signed in to sign in", async () => {
    const { app } = setup();

    const response = await app.request("/api/admin");

    expect(response.status).toBe(401);
    expect((await errorBody(response)).code).toBe("sign_in_required");
  });

  it("refuses an account that is signed in but is not an administrator", async () => {
    const { app } = setup();

    const response = await app.request("/api/admin", { headers: as("sam") });

    expect(response.status).toBe(403);
    expect((await errorBody(response)).code).toBe("not_allowed");

    const appointed = await post(app, "/api/admin/administrators", { email: "ada@example.com" }, as("sam"));
    expect(appointed.status).toBe(403);
  });

  it("refuses writes the same way, so nothing can be appointed without the gate", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const removed = await app.request(`/api/admin/administrators/${USERS.vito.id}`, {
      method: "DELETE",
      headers: as("ada"),
    });
    expect(removed.status).toBe(403);
    expect(await site.isAdministrator(USERS.vito.id)).toBe(true);
  });
});

describe("administrators", () => {
  it("lists the administrators for one of them, and says who is asking", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, new Date(NOW.getTime() + 60_000));

    const response = await app.request("/api/admin", { headers: as("vito") });

    expect(response.status).toBe(200);
    const body = (await response.json()) as AdminResponse;
    expect(body.me).toBe(USERS.vito.id);
    // Newest appointment first.
    expect(body.administrators.map((administrator) => administrator.email)).toEqual([
      "ada@example.com",
      "vito@example.com",
    ]);
    expect(body.administrators[1]).toMatchObject({ userId: USERS.vito.id, name: "Vito", accountId: null });
  });

  it("appoints an account by the email it signed up with", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const response = await post(app, "/api/admin/administrators", { email: "Sam@Example.com" }, as("vito"));

    expect(response.status).toBe(201);
    const body = (await response.json()) as AdministratorResponse;
    expect(body.administrator).toMatchObject({ userId: USERS.sam.id, email: "sam@example.com", name: "Sam" });
    expect(await site.isAdministrator(USERS.sam.id)).toBe(true);
  });

  it("refuses an email no account signed up with, an account that is already an administrator, and a bad body", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, NOW);

    const unknown = await post(app, "/api/admin/administrators", { email: "nobody@example.com" }, as("vito"));
    expect(unknown.status).toBe(404);
    expect((await errorBody(unknown)).fields?.email).toBeTruthy();

    const again = await post(app, "/api/admin/administrators", { email: "ada@example.com" }, as("vito"));
    expect(again.status).toBe(409);
    expect((await errorBody(again)).code).toBe("conflict");

    const empty = await post(app, "/api/admin/administrators", {}, as("vito"));
    expect(empty.status).toBe(400);
    expect((await errorBody(empty)).fields?.email).toBeTruthy();
  });

  it("removes an administrator, but never the one who asks", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await site.addAdministrator(USERS.ada.id, NOW);

    const removed = await app.request(`/api/admin/administrators/${USERS.ada.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(removed.status).toBe(204);
    expect(await site.isAdministrator(USERS.ada.id)).toBe(false);

    const myself = await app.request(`/api/admin/administrators/${USERS.vito.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(myself.status).toBe(403);
    expect(await site.isAdministrator(USERS.vito.id)).toBe(true);

    const missing = await app.request(`/api/admin/administrators/${USERS.sam.id}`, {
      method: "DELETE",
      headers: as("vito"),
    });
    expect(missing.status).toBe(404);
  });
});

describe("the site's figures", () => {
  it("counts what the site holds, joining the names of one account into one person", async () => {
    const { app, site, store } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    // A public pod with six games, two of them inside the last 30 days, and a private pod with one old game.
    const first = await store.createPod({
      name: "First_Pod#Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: "hash-1",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await store.createPod({
      name: "Second_Pod#Pod",
      tagline: null,
      isPrivate: true,
      ownerKeyHash: "hash-2",
      players: [{ name: "Ana", commanderCardId: null }, { name: "Cyd", commanderCardId: null }],
    });
    const [anaOfFirst, ben] = first.players;
    const [anaOfSecond, cyd] = second.players;
    if (!anaOfFirst || !ben || !anaOfSecond || !cyd) throw new Error("The roster was not built.");

    // The same account claimed the name Ana in both pods, so it is one person.
    await store.claimPlayer(first.pod.id, anaOfFirst.id, USERS.vito.id, NOW);
    await store.claimPlayer(second.pod.id, anaOfSecond.id, USERS.vito.id, NOW);

    for (const playedOn of ["2027-06-04", "2027-07-07", "2027-08-11", "2027-10-01", "2027-12-02", "2027-12-10"]) {
      await store.createGame(first.pod.id, gameAt(playedOn, [anaOfFirst.id, ben.id]), null);
    }
    await store.createGame(second.pod.id, gameAt("2027-05-20", [anaOfSecond.id, cyd.id]), null);

    const response = await app.request("/api/admin", { headers: as("vito") });

    expect(response.status).toBe(200);
    // Today is 16 December 2027, so the recent games are those of 2 December and 10 December.
    const body = (await response.json()) as AdminResponse;
    expect(body.statistics).toEqual({
      pods: { all: 2, onBoard: 1, private: 1, hidden: 0 },
      players: 4,
      people: 3,
      games: 7,
      accounts: 3,
      recent: { games: 2, people: 2 },
      recentDays: 30,
    });
  });

  it("counts nothing on an empty site, and still names every account", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.ada.id, NOW);

    const body = (await (await app.request("/api/admin", { headers: as("ada") })).json()) as AdminResponse;

    expect(body.statistics).toEqual({
      pods: { all: 0, onBoard: 0, private: 0, hidden: 0 },
      players: 0,
      people: 0,
      games: 0,
      accounts: 3,
      recent: { games: 0, people: 0 },
      recentDays: 30,
    });
  });
});

describe("pods, for the administrator", () => {
  const OWNER_KEY = "the-first-pods-owner-key";
  const FIRST_POD = "Thursday_Night#Pod";
  const SECOND_POD = "Weekend_Pod#Pod";
  const podUrl = (name: string) => `/api/pods/${encodeURIComponent(name)}`;
  const adminPodUrl = (name: string) => `/api/admin/pods/${encodeURIComponent(name)}`;

  /** Two pods that each have enough games to stand on the board. */
  async function twoRankedPods() {
    const world = setup();
    const first = await world.store.createPod({
      name: FIRST_POD,
      tagline: "Games after work",
      isPrivate: false,
      ownerKeyHash: hashOwnerKey(OWNER_KEY),
      players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
    });
    const second = await world.store.createPod({
      name: SECOND_POD,
      tagline: null,
      isPrivate: true,
      ownerKeyHash: hashOwnerKey("the-second-pods-owner-key"),
      players: [{ name: "Cyd", commanderCardId: null }, { name: "Dee", commanderCardId: null }],
    });
    for (const [index, pod] of [first, second].entries()) {
      for (const day of [3, 9, 14, 21, 27]) {
        await world.store.createGame(
          pod.pod.id,
          gameAt(`2027-10-${String(day).padStart(2, "0")}`, [pod.players[0]!.id, pod.players[1]!.id]),
          null,
        );
      }
      if (index === 1) await world.store.addMember(pod.pod.id, USERS.vito.id, "member");
    }
    await world.store.upsertMember(first.pod.id, USERS.vito.id, "owner");
    await world.site.addAdministrator(USERS.vito.id, NOW);
    return { ...world, first: first.pod, second: second.pod };
  }

  it("finds pods by any part of their name, ignoring case, and shows what each holds", async () => {
    const { app } = await twoRankedPods();

    const byName = (await (await app.request("/api/admin/pods?q=night", { headers: as("vito") })).json()) as AdminPodsResponse;
    expect(byName.pods.map((pod) => pod.name)).toEqual([FIRST_POD]);
    expect(byName.pods[0]).toMatchObject({
      name: FIRST_POD,
      isPrivate: false,
      hidden: false,
      players: 2,
      games: 5,
      // Games written straight to the store earn no trophies; only a saved game does.
      trophies: 0,
      lastPlayedOn: "2027-10-27",
    });
    expect(byName.pods[0]).not.toHaveProperty("slug");

    // The hashtag half is part of the name, so it is found too, in any casing.
    const byHashtag = (await (await app.request(`/api/admin/pods?q=${encodeURIComponent("WEEKEND_pod#POD")}`, { headers: as("vito") })).json()) as AdminPodsResponse;
    expect(byHashtag.pods.map((pod) => pod.name)).toEqual([SECOND_POD]);
    const byTag = (await (await app.request("/api/admin/pods?q=%23pod", { headers: as("vito") })).json()) as AdminPodsResponse;
    expect(byTag.pods.map((pod) => pod.name)).toEqual([SECOND_POD, FIRST_POD]);

    // With no text, every pod stands in the list, newest first.
    const all = (await (await app.request("/api/admin/pods", { headers: as("vito") })).json()) as AdminPodsResponse;
    expect(all.pods.map((pod) => pod.name)).toEqual([SECOND_POD, FIRST_POD]);
  });

  it("keeps the list and the change behind the gate", async () => {
    const { app } = await twoRankedPods();

    expect((await app.request("/api/admin/pods")).status).toBe(401);
    expect((await app.request("/api/admin/pods", { headers: as("sam") })).status).toBe(403);
    const patch = (headers: Record<string, string>) =>
      app.request(adminPodUrl(FIRST_POD), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ hidden: true }),
      });
    expect((await patch(as("sam"))).status).toBe(403);
    expect(((await (await app.request("/api/leaderboard")).json()) as LeaderboardResponse).pods).toHaveLength(2);
  });

  it("hides a pod from the board and from the rarity count, leaves its own page alone, and takes it back", async () => {
    const { app, store } = await twoRankedPods();
    expect((await store.countPodsHoldingTrophies(5)).rankedPods).toBe(2);

    const hidden = await app.request(adminPodUrl(FIRST_POD), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...as("vito") },
      body: JSON.stringify({ hidden: true }),
    });

    expect(hidden.status).toBe(200);
    expect(((await hidden.json()) as AdminPodResponse).pod.hidden).toBe(true);

    // The board leaves the pod out, in either scope.
    for (const scope of ["all", "season"]) {
      const board = (await (await app.request(`/api/leaderboard?scope=${scope}`)).json()) as LeaderboardResponse;
      expect(board.pods.map((entry) => entry.pod.name)).toEqual([SECOND_POD]);
    }
    expect((await store.countPodsHoldingTrophies(5)).rankedPods).toBe(1);

    // The pod's own page and its games are untouched.
    const page = await app.request(podUrl(FIRST_POD));
    expect(page.status).toBe(200);
    expect(((await page.json()) as PodResponse).pod.name).toBe(FIRST_POD);
    expect((await app.request(`${podUrl(FIRST_POD)}/games`)).status).toBe(200);

    // The figures no longer count it as being on the board, and count it as hidden.
    const admin = (await (await app.request("/api/admin", { headers: as("vito") })).json()) as AdminResponse;
    expect(admin.statistics.pods).toEqual({ all: 2, onBoard: 1, private: 1, hidden: 1 });

    // Whoever holds the owner key is told, on the pod's access, why the pod is not on the board.
    const access = (await (await app.request(`${podUrl(FIRST_POD)}/access`, { headers: { "x-owner-key": OWNER_KEY } })).json()) as AccessResponse;
    expect(access.hiddenFromBoard).toBe(true);

    const shown = await app.request(adminPodUrl(FIRST_POD), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...as("vito") },
      body: JSON.stringify({ hidden: false }),
    });
    expect(((await shown.json()) as AdminPodResponse).pod.hidden).toBe(false);
    expect(((await (await app.request("/api/leaderboard")).json()) as LeaderboardResponse).pods).toHaveLength(2);
  });

  it("refuses a change that does not say whether the pod is hidden, and a pod that does not exist", async () => {
    const { app } = await twoRankedPods();
    const patch = (podName: string, body: unknown) =>
      app.request(adminPodUrl(podName), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...as("vito") },
        body: JSON.stringify(body),
      });

    expect((await patch(FIRST_POD, {})).status).toBe(400);
    expect((await patch("No_Such_Pod#Pod", { hidden: true })).status).toBe(404);
  });

  it("tells an account that its own pod is hidden, on its profile", async () => {
    const { app, store, first } = await twoRankedPods();
    await store.setPodHidden(first.id, true);

    const me = (await (await app.request("/api/me", { headers: as("vito") })).json()) as MeResponse;

    // Vito owns the first pod and is only a member of the second.
    expect(me.pods.map((membership) => [membership.pod.name, membership.hiddenFromBoard])).toEqual([
      [SECOND_POD, false],
      [FIRST_POD, true],
    ]);
  });
});

describe("the announcement", () => {
  const patch = (app: ReturnType<typeof createApp>, body: unknown, headers: Record<string, string>) =>
    app.request("/api/admin/site", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("is shown to everyone once it is set, and only an administrator may set it", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    expect(((await (await app.request("/api/site")).json()) as SiteResponse).announcement).toBeNull();
    expect((await patch(app, { announcement: "Maintenance on Sunday" }, as("sam"))).status).toBe(403);
    expect((await patch(app, { announcement: "Maintenance on Sunday" }, {})).status).toBe(401);

    const saved = await patch(app, { announcement: "  Maintenance\n on   Sunday " }, as("vito"));

    expect(saved.status).toBe(200);
    const first = (await saved.json()) as AdminSiteResponse;
    // The announcement is one paragraph: line breaks become spaces and the ends are trimmed.
    expect(first.announcement?.text).toBe("Maintenance on Sunday");
    expect(first.announcement?.id).toBeTruthy();
    expect(((await (await app.request("/api/site")).json()) as SiteResponse).announcement).toEqual(first.announcement);
  });

  it("gets a new id with every change, so a browser shows a new announcement again", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const first = (await (await patch(app, { announcement: "One" }, as("vito"))).json()) as AdminSiteResponse;
    const again = (await (await patch(app, { announcement: "One" }, as("vito"))).json()) as AdminSiteResponse;

    expect(again.announcement?.text).toBe("One");
    expect(again.announcement?.id).not.toBe(first.announcement?.id);
  });

  it("is removed by null or by text that is empty once trimmed", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await patch(app, { announcement: "One" }, as("vito"));

    expect(((await (await patch(app, { announcement: "   " }, as("vito"))).json()) as AdminSiteResponse).announcement).toBeNull();
    await patch(app, { announcement: "Two" }, as("vito"));
    expect(((await (await patch(app, { announcement: null }, as("vito"))).json()) as AdminSiteResponse).announcement).toBeNull();
    expect(((await (await app.request("/api/site")).json()) as SiteResponse).announcement).toBeNull();
  });

  it("refuses text that is too long or not text", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const tooLong = await patch(app, { announcement: "x".repeat(LIMITS.announcement + 1) }, as("vito"));
    expect(tooLong.status).toBe(400);
    expect((await errorBody(tooLong)).fields?.announcement).toBeTruthy();

    const notText = await patch(app, { announcement: 42 }, as("vito"));
    expect(notText.status).toBe(400);
  });
});

describe("the choices pods and accounts make", () => {
  /** A pod made through the API, with the owner key that may record its games. */
  async function podThroughApi(app: ReturnType<typeof createApp>) {
    const response = await post(app, "/api/pods", {
      name: "Switched_Pod#Pod",
      tagline: null,
      isPrivate: false,
      players: [
        { name: "Ana", commanderCardId: null },
        { name: "Ben", commanderCardId: null },
      ],
    });
    expect(response.status).toBe(201);
    const created = (await response.json()) as CreatePodResponse & { ownerToken: string };
    const rosterResponse = await app.request(`/api/pods/${encodeURIComponent(created.pod.name)}/players`);
    const roster = (await rosterResponse.json()) as PlayerListResponse;
    return { ...created, players: roster.players };
  }

  async function saveGame(
    app: ReturnType<typeof createApp>,
    pod: Awaited<ReturnType<typeof podThroughApi>>,
    playedOn: string,
  ): Promise<SaveGameResponse> {
    const response = await app.request(`/api/pods/${encodeURIComponent(pod.pod.name)}/games`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-owner-key": pod.ownerToken },
      body: JSON.stringify(gameAt(playedOn, pod.players.map((player) => player.id))),
    });
    expect(response.status).toBe(201);
    return (await response.json()) as SaveGameResponse;
  }

  const patchSite = (app: ReturnType<typeof createApp>, body: unknown, headers: Record<string, string>) =>
    app.request("/api/admin/site", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("offers every choice until one is switched off, then takes it out of what the site shares", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    const before = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(before.options.accents).toContain("red");
    expect(before.options.trophies).toContain("rule-0");

    const changed = await patchSite(app, { switches: { accents: ["red"], trophies: ["rule-0"] } }, as("vito"));

    expect(changed.status).toBe(200);
    expect(((await changed.json()) as AdminSiteResponse).switches).toMatchObject({ accents: ["red"], trophies: ["rule-0"] });
    const after = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(after.options.accents).not.toContain("red");
    expect(after.options.patterns).toEqual(before.options.patterns);
    expect(after.options.trophies).not.toContain("rule-0");
  });

  it("refuses a choice the app does not hold, a default, and a change from anyone but an administrator", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const unknown = await patchSite(app, { switches: { accents: ["pink"] } }, as("vito"));
    expect(unknown.status).toBe(400);
    expect((await errorBody(unknown)).fields?.["switches.accents"]).toBeTruthy();

    const unknownTrophy = await patchSite(app, { switches: { trophies: ["made-up"] } }, as("vito"));
    expect(unknownTrophy.status).toBe(400);

    const gold = await patchSite(app, { switches: { accents: ["gold"] } }, as("vito"));
    expect(gold.status).toBe(400);
    expect((await errorBody(gold)).fields?.["switches.accents"]).toContain("stays offered");
    // Nothing of a refused change is saved.
    expect((await site.switches()).accents).toEqual([]);

    expect((await patchSite(app, { switches: { accents: ["red"] } }, as("sam"))).status).toBe(403);
    expect((await patchSite(app, {}, as("vito"))).status).toBe(400);
  });

  it("lets a pod keep a switched-off color scheme but not choose it anew", async () => {
    const { app, site, store } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    const pod = await podThroughApi(app);
    let currentName = pod.pod.name;
    const patchPod = (body: unknown) =>
      app.request(`/api/pods/${encodeURIComponent(currentName)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-owner-key": pod.ownerToken },
        body: JSON.stringify(body),
      });

    // Red is chosen while it is offered.
    expect((await patchPod({ accent: "red" })).status).toBe(200);
    await site.setSwitches({ ...NO_SITE_SWITCHES, accents: ["red"] }, NOW);

    // The pod keeps red while its name changes; its address follows its name.
    const renamed = await patchPod({ name: "Still_Red#Pod" });
    expect(renamed.status).toBe(200);
    expect(((await renamed.json()) as PodResponse).pod.skin.accent).toBe("red");
    currentName = "Still_Red#Pod";

    // Choosing red anew is refused, and nothing changes.
    expect((await patchPod({ accent: "blue" })).status).toBe(200);
    const refused = await patchPod({ accent: "red" });
    expect(refused.status).toBe(400);
    expect((await errorBody(refused)).fields?.accent).toContain("no longer offered");
    expect((await store.findPodByName(currentName))?.accent).toBe("blue");
  });

  it("lets an account keep a switched-off part of its card but not choose it anew", async () => {
    const { app, site, store } = setup();
    await site.setSwitches({ ...NO_SITE_SWITCHES, hairs: ["spiky"] }, NOW);
    const card = (hair: string, flavor: string | null) => ({
      card: { ...DEFAULT_PLAYER_CARD, hair, flavor },
    });

    // The default card has short hair, so choosing spiky is refused.
    const refused = await app.request("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...as("vito") },
      body: JSON.stringify(card("spiky", null)),
    });
    expect(refused.status).toBe(400);
    expect((await errorBody(refused)).fields?.["card.hair"]).toContain("no longer offered");

    // Short hair is chosen while it is offered, then it is switched off; the card still saves.
    await site.setSwitches(NO_SITE_SWITCHES, NOW);
    const chosen = await app.request("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...as("vito") },
      body: JSON.stringify(card("spiky", null)),
    });
    expect(chosen.status).toBe(200);
    await site.setSwitches({ ...NO_SITE_SWITCHES, hairs: ["spiky", "short"] }, NOW);
    const kept = await app.request("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...as("vito") },
      body: JSON.stringify(card("spiky", "Still mine")),
    });
    expect(kept.status).toBe(200);
    expect((await store.findAccountCard(USERS.vito.id))?.card.flavor).toBe("Still mine");
  });

  it("stops awarding a switched-off trophy while the ones already earned stay", async () => {
    const { app, site } = setup();
    const pod = await podThroughApi(app);

    await site.setSwitches({ ...NO_SITE_SWITCHES, trophies: ["the-99"] }, NOW);
    const first = await saveGame(app, pod, "2027-10-03");
    expect(first.awards.map((award) => award.trophyId)).not.toContain("the-99");

    // Ten games would earn The 99. With the trophy switched off they do not.
    for (const day of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const saved = await saveGame(app, pod, `2027-10-${String(day).padStart(2, "0")}`);
      expect(saved.awards.map((award) => award.trophyId)).not.toContain("the-99");
    }

    await site.setSwitches(NO_SITE_SWITCHES, NOW);
    const awarded = await saveGame(app, pod, "2027-10-13");
    expect(awarded.awards.map((award) => award.trophyId)).toContain("the-99");

    // Switched off again, the trophy stays on the pod's shelves with its points.
    await site.setSwitches({ ...NO_SITE_SWITCHES, trophies: ["the-99"] }, NOW);
    const trophies = (await (await app.request(`/api/pods/${encodeURIComponent(pod.pod.name)}/trophies`)).json()) as PodTrophiesResponse;
    expect(JSON.stringify(trophies)).toContain("the-99");
  });
});

describe("fonts", () => {
  const encoder = new TextEncoder();
  const WOFF2 = new Uint8Array([...encoder.encode("wOF2"), 0, 1, 2, 3, 4, 5, 6, 7]);

  function upload(app: ReturnType<typeof createApp>, body: Uint8Array, headers: Record<string, string>, name = "My+Font.woff2") {
    return app.request(`/api/admin/site/fonts/display?name=${name}`, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream", ...headers },
      body,
    });
  }

  it("is kept by its bytes and served to every page with its own type", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const uploaded = await upload(app, WOFF2, as("vito"));

    expect(uploaded.status).toBe(200);
    const font = ((await uploaded.json()) as AdminFontResponse).font;
    expect(font).toMatchObject({ slot: "display", format: "woff2", fileName: "My Font.woff2", bytes: WOFF2.length });

    // Every page learns the font and its id, and the file answers at the address built from it.
    const shared = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(shared.fonts).toEqual([font]);
    const file = await app.request(`/api/site/fonts/display?v=${font?.id ?? ""}`);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("font/woff2");
    expect(file.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(WOFF2);
  });

  it("gets a new id with every upload, so a browser never keeps the old file for the new one", async () => {
    const { app, site, advance } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const first = ((await (await upload(app, WOFF2, as("vito"))).json()) as AdminFontResponse).font;
    // The clock moves on between the two uploads, as it does between any two real ones.
    advance(5_000);
    const second = ((await (await upload(app, WOFF2, as("vito"))).json()) as AdminFontResponse).font;
    expect(second?.id).not.toBe(first?.id);
  });

  it("refuses a file that is not a font, an empty body and a file that is too large", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const notFont = await upload(app, encoder.encode("<html>a web page</html>"), as("vito"));
    expect(notFont.status).toBe(400);
    expect((await errorBody(notFont)).fields?.file).toContain("not a font file");

    const empty = await upload(app, new Uint8Array(0), as("vito"));
    expect(empty.status).toBe(400);

    const tooLarge = await upload(app, new Uint8Array(LIMITS.fontBytes + 1), as("vito"));
    expect(tooLarge.status).toBe(400);
    expect((await errorBody(tooLarge)).fields?.file).toContain("at most 2 MB");
    expect(await site.font("display")).toBeNull();
  });

  it("is returned to the app's own font by a removal", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await upload(app, WOFF2, as("vito"));

    const removed = await app.request("/api/admin/site/fonts/display", { method: "DELETE", headers: as("vito") });
    expect(removed.status).toBe(204);
    expect(((await (await app.request("/api/site")).json()) as SiteResponse).fonts).toEqual([]);
    expect((await app.request(`/api/site/fonts/display?v=${(await site.fonts()).length}`)).status).toBe(404);

    // There is nothing left to remove.
    expect((await app.request("/api/admin/site/fonts/display", { method: "DELETE", headers: as("vito") })).status).toBe(404);
  });

  it("stands behind the gate, and knows only the two slots", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    expect((await upload(app, WOFF2, {})).status).toBe(401);
    expect((await upload(app, WOFF2, as("sam"))).status).toBe(403);
    expect((await upload(app, WOFF2, as("vito"))).status).toBe(200);
    const otherSlot = await app.request("/api/admin/site/fonts/title?name=x", {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream", ...as("vito") },
      body: WOFF2,
    });
    expect(otherSlot.status).toBe(404);
  });
});

describe("icons", () => {
  const encoder = new TextEncoder();
  const grid = (color: string) => Array.from({ length: 12 }, () => new Array<string>(12).fill(color));

  function png(width: number, height: number): Uint8Array {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    bytes.set([0, 0, 0, 13], 8);
    bytes.set(encoder.encode("IHDR"), 12);
    new DataView(bytes.buffer).setUint32(16, width);
    new DataView(bytes.buffer).setUint32(20, height);
    return bytes;
  }

  const put = (app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string>, raw = false) =>
    app.request(path, {
      method: "PUT",
      headers: { "Content-Type": raw ? "image/png" : "application/json", ...headers },
      body: raw ? (body as Uint8Array) : JSON.stringify(body),
    });

  it("saves a pixel icon cell by cell and hands it to every page", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const saved = await put(app, "/api/admin/site/pixel-icons/glyph:dice", { cells: grid("gold") }, as("vito"));

    expect(saved.status).toBe(200);
    const icon = ((await saved.json()) as AdminPixelIconResponse).icon;
    expect(icon?.slot).toBe("glyph:dice");
    expect(icon?.cells).toHaveLength(12);

    const shared = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(shared.pixelIcons).toEqual([icon]);
    expect(shared.pictures).toEqual([]);
  });

  it("refuses a pixel icon that breaks the rules, names the slot, and stays behind the gate", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const outside = await put(app, "/api/admin/site/pixel-icons/glyph:star", { cells: grid("neon") }, as("vito"));
    expect(outside.status).toBe(400);
    expect((await errorBody(outside)).fields?.cells).toContain("not a color of the palette");

    // A card's symbol is one color only.
    const twoColors = grid("ink").map((row, y) => row.map((cell, x) => ((x + y) % 3 === 0 ? "cream" : cell)));
    expect((await put(app, "/api/admin/site/pixel-icons/symbol:sun", { cells: twoColors }, as("vito"))).status).toBe(400);

    expect((await put(app, "/api/admin/site/pixel-icons/glyph:dragon", { cells: grid("gold") }, as("vito"))).status).toBe(404);
    expect((await put(app, "/api/admin/site/pixel-icons/glyph:star", { cells: grid("gold") }, as("sam"))).status).toBe(403);
    expect(await site.pixelIcons()).toEqual([]);
  });

  it("returns a pixel icon to the app's own by a removal", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await put(app, "/api/admin/site/pixel-icons/glyph:cup", { cells: grid("gold") }, as("vito"));

    const removed = await app.request("/api/admin/site/pixel-icons/glyph:cup", { method: "DELETE", headers: as("vito") });
    expect(removed.status).toBe(204);
    expect(await site.pixelIcons()).toEqual([]);
    expect((await app.request("/api/admin/site/pixel-icons/glyph:cup", { method: "DELETE", headers: as("vito") })).status).toBe(404);
  });

  it("keeps a picture by its bytes and serves it as a PNG to every page", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    const file = png(32, 32);

    const saved = await put(app, "/api/admin/site/pictures/pod-settings?name=Gear.png", file, as("vito"), true);

    expect(saved.status).toBe(200);
    const picture = ((await saved.json()) as AdminPictureResponse).picture;
    expect(picture).toMatchObject({ slot: "pod-settings", fileName: "Gear.png", bytes: 33, width: 32, height: 32 });

    const shared = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(shared.pictures).toEqual([picture]);
    const served = await app.request(`/api/site/pictures/pod-settings?v=${picture?.id ?? ""}`);
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("image/png");
    expect(served.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(file);

    expect((await app.request("/api/admin/site/pictures/pod-settings", { method: "DELETE", headers: as("vito") })).status).toBe(204);
    expect((await app.request("/api/site/pictures/pod-settings")).status).toBe(404);
    expect(await site.pictures()).toEqual([]);
  });

  it("refuses a picture that is not a PNG or is too large, and a slot it does not know", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const notPng = await put(app, "/api/admin/site/pictures/sound-on", encoder.encode("GIF89a"), as("vito"), true);
    expect(notPng.status).toBe(400);
    expect((await errorBody(notPng)).fields?.file).toContain("not a PNG");

    const tooWide = await put(app, "/api/admin/site/pictures/sound-on", png(128, 16), as("vito"), true);
    expect(tooWide.status).toBe(400);
    expect((await errorBody(tooWide)).fields?.file).toContain("at most 64 by 64 pixels");

    expect((await put(app, "/api/admin/site/pictures/logo", png(16, 16), as("vito"), true)).status).toBe(404);
    expect((await put(app, "/api/admin/site/pictures/sound-on", png(16, 16), as("sam"), true)).status).toBe(403);
    expect(await site.pictures()).toEqual([]);
  });
});

describe("seasons", () => {
  const put = (app: ReturnType<typeof createApp>, id: string, body: unknown, headers: Record<string, string>) =>
    app.request(`/api/admin/site/seasons/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("sets up a season's look under the calendar's number, and hands it to every page", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const saved = await put(app, "2027-09", { number: 3, accent: "green", scene: "forest" }, as("vito"));

    expect(saved.status).toBe(200);
    const season = ((await saved.json()) as AdminSeasonResponse).season;
    expect(season).toMatchObject({ id: "2027-09", number: 3, accent: "green", scene: "forest" });

    await put(app, "2027-05", { number: 2, accent: "blue", scene: "island" }, as("vito"));
    // A season that is set up again is changed, not added twice.
    const changed = await put(app, "2027-09", { number: 3, accent: "red", scene: "mountain" }, as("vito"));
    expect(((await changed.json()) as AdminSeasonResponse).season).toMatchObject({ number: 3, scene: "mountain" });

    const shared = (await (await app.request("/api/site")).json()) as SiteResponse;
    expect(shared.seasons.map((look) => [look.id, look.number])).toEqual([
      ["2027-05", 2],
      ["2027-09", 3],
    ]);
  });

  it("keeps each season to the calendar's number, sets up Season 0 like any other, and refuses a season that is not on the calendar or a bad setup", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await put(app, "2027-09", { number: 3, accent: "green", scene: "forest" }, as("vito"));

    // Season 1 cannot be given Season 3's number: a season is named the same way everywhere.
    const taken = await put(app, "2027-01", { number: 3, accent: "gold", scene: "city" }, as("vito"));
    expect(taken.status).toBe(400);
    expect((await errorBody(taken)).fields?.number).toContain("the calendar, 1");

    // March is inside a season, but no season starts in it.
    expect((await put(app, "2027-03", { number: 1, accent: "gold", scene: "city" }, as("vito"))).status).toBe(400);
    const bad = await put(app, "2027-01", { number: 1, accent: "pink", scene: "moon" }, as("vito"));
    expect(bad.status).toBe(400);
    expect(Object.keys((await errorBody(bad)).fields ?? {}).sort()).toEqual(["accent", "scene"]);
    expect((await site.seasons()).map((season) => season.id)).toEqual(["2027-09"]);

    // Season 0, all of 2026, is set up like any other season.
    const zero = await put(app, "2026-01", { number: 0, accent: "gold", scene: "city" }, as("vito"));
    expect(zero.status).toBe(200);
    expect(((await zero.json()) as AdminSeasonResponse).season).toMatchObject({ id: "2026-01", number: 0, accent: "gold", scene: "city" });
    expect((await site.seasons()).map((season) => season.id)).toEqual(["2026-01", "2027-09"]);
  });

  it("removes a season's setup with null, and stands behind the gate", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    await put(app, "2027-09", { number: 3, accent: "green", scene: "forest" }, as("vito"));

    const removed = await put(app, "2027-09", null, as("vito"));
    expect(removed.status).toBe(200);
    expect(((await removed.json()) as AdminSeasonResponse).season).toBeNull();
    expect((await put(app, "2027-09", null, as("vito"))).status).toBe(404);
    expect(await site.seasons()).toEqual([]);

    expect((await put(app, "2027-09", { number: 3, accent: "green", scene: "forest" }, {})).status).toBe(401);
    expect((await put(app, "2027-09", { number: 3, accent: "green", scene: "forest" }, as("sam"))).status).toBe(403);
  });
});

describe("a name's first game", () => {
  it("is the date of its earliest game, and null before the name has played", async () => {
    const { app, store } = setup();
    const created = await store.createPod({
      name: "First_Game#Pod",
      tagline: null,
      isPrivate: false,
      ownerKeyHash: hashOwnerKey("first-game-key"),
      players: [
        { name: "Ana", commanderCardId: null },
        { name: "Ben", commanderCardId: null },
        { name: "Cyd", commanderCardId: null },
      ],
    });
    const [ana, ben] = created.players;
    if (!ana || !ben) throw new Error("The roster was not built.");
    await store.createGame(created.pod.id, gameAt("2027-10-20", [ana.id, ben.id]), null);
    await store.createGame(created.pod.id, gameAt("2027-09-03", [ana.id, ben.id]), null);

    const roster = (await (await app.request(`/api/pods/${encodeURIComponent(created.pod.name)}/players`)).json()) as PlayerListResponse;

    expect(roster.players.map((player) => [player.name, player.firstPlayedOn])).toEqual([
      ["Ana", "2027-09-03"],
      ["Ben", "2027-09-03"],
      ["Cyd", null],
    ]);
  });
});

describe("the record of requests and errors", () => {
  it("counts a request that failed once, keeps its error, and answers in the API's usual shape", async () => {
    const { app, site, store } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);
    // A store that cannot answer makes the leaderboard route throw, as a database outage would.
    store.listPods = async () => {
      throw new Error("the database closed the connection");
    };
    const printed = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const failed = await app.request("/api/leaderboard", { headers: { "x-owner-key": "a-secret-key" } });

    expect(failed.status).toBe(500);
    expect(await errorBody(failed)).toEqual({
      error: "The server failed on that request. Try again.",
      code: "server_error",
    });
    // The error is printed to the server's own log too.
    expect(printed).toHaveBeenCalledTimes(1);
    printed.mockRestore();

    const admin = (await (await app.request("/api/admin", { headers: as("vito") })).json()) as AdminResponse;
    const health = admin.health;
    expect(health.checks).toEqual({ api: "ok", database: "ok", ai: "not configured" });
    // A request is noted once it is answered, so the request asking for these figures is not among them yet.
    expect(health.requests.lastHour).toEqual({ answered: 0, refused: 0, failed: 1 });
    expect(health.errors).toHaveLength(1);
    expect(health.errors[0]).toMatchObject({
      method: "GET",
      path: "/api/leaderboard",
      status: 500,
      message: "the database closed the connection",
    });
    // Only the path is kept: the query string, the headers and the body never enter the record.
    expect(JSON.stringify(health)).not.toContain("a-secret-key");
  });

  it("refused requests are told apart from failed ones, and an unknown route is a refusal", async () => {
    const { app, record } = setup();

    await app.request("/api/admin");
    await app.request("/api/admin", { headers: as("sam") });
    await app.request("/api/nothing-here?q=private@example.com");
    await app.request("/api/leaderboard");

    const snapshot = record.snapshot();
    // The request that asks for the figures is answered before it is noted, so one request has been answered.
    expect(snapshot.requests.lastHour).toEqual({ answered: 1, refused: 3, failed: 0 });
    expect(snapshot.errors).toEqual([]);
    expect(snapshot.requests.slowest.length).toBeLessThanOrEqual(5);
    // Only the path is kept: the query string never enters the record.
    expect(JSON.stringify(snapshot)).not.toContain("private@example.com");
    expect(Object.keys(snapshot.requests.slowest[0] ?? { at: 1 }).sort()).toEqual(["at", "method", "ms", "path", "status"]);
  });
});

describe("the account's profile", () => {
  it("says whether the account is an administrator, so the top bar knows whether to offer the Admin page", async () => {
    const { app, site } = setup();
    await site.addAdministrator(USERS.vito.id, NOW);

    const vito = (await (await app.request("/api/me", { headers: as("vito") })).json()) as MeResponse;
    const sam = (await (await app.request("/api/me", { headers: as("sam") })).json()) as MeResponse;

    expect(vito.siteAdmin).toBe(true);
    expect(sam.siteAdmin).toBe(false);
  });
});
