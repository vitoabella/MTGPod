import { describe, expect, it } from "vitest";

import type {
  AccessResponse,
  AccountIdCheckResponse,
  AccountIdentity,
  ApiError,
  ClaimLinkResponse,
  ClaimStatusResponse,
  CommanderCard,
  CommanderSearchResponse,
  CreatePodResponse,
  GameListResponse,
  InviteLinkResponse,
  MeCardResponse,
  MeResponse,
  MemberListResponse,
  MyDecksResponse,
  MyStatsResponse,
  PlayerListResponse,
  PlayerResponse,
  PlayerStatsResponse,
  PodNameCheckResponse,
  PodOverviewResponse,
  PodResponse,
  PodStatisticsResponse,
  PodTrophiesResponse,
  SaveGameResponse,
  SessionUser,
  StatsResponse,
  UpdateIdentityResponse,
} from "../shared/api";
import { DEFAULT_PLAYER_CARD, LIMITS, type PlayerCard } from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { levelFor, progressFor, titleFor } from "../shared/level";
import { ScryfallUnavailableError, type ScryfallClient } from "./scryfall";
import { createMemoryStore } from "./store-memory";
import { hashOwnerKey } from "./owner-key";

/** Local noon on a fixed day, so "today" and the current season are predictable. */
const NOW = new Date(2027, 11, 16, 12, 0, 0);
const CURRENT_SEASON = "2027-09";

const atraxa: CommanderCard = {
  id: "cmd-atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{3}{W}{U}{B}{G}",
  typeLine: "Legendary Creature — Phyrexian Angel Horror",
  imageUrl: "https://cards.scryfall.io/small/front/a/b.jpg",
  artUrl: "https://cards.scryfall.io/art_crop/front/a/b.jpg",
  scryfallUri: "https://scryfall.com/card/2x2/205/atraxa-praetors-voice",
  artist: "Anthony Palumbo",
  setCode: "2x2",
  setName: "Double Masters 2022",
};

const krenko: CommanderCard = {
  id: "cmd-krenko",
  name: "Krenko, Mob Boss",
  colorIdentity: ["R"],
  manaCost: "{2}{R}{R}",
  typeLine: "Legendary Creature — Goblin Warrior",
  imageUrl: "https://cards.scryfall.io/small/front/c/d.jpg",
  artUrl: "https://cards.scryfall.io/art_crop/front/c/d.jpg",
  scryfallUri: "https://scryfall.com/card/m13/138/krenko-mob-boss",
  artist: "Karl Kopinski",
  setCode: "m13",
  setName: "Magic 2013",
};

const talrand: CommanderCard = {
  id: "cmd-talrand",
  name: "Talrand, Sky Summoner",
  colorIdentity: ["U"],
  manaCost: "{2}{U}{U}",
  typeLine: "Legendary Creature — Merfolk Wizard",
  imageUrl: "https://cards.scryfall.io/small/front/t/a.jpg",
  artUrl: "https://cards.scryfall.io/art_crop/front/t/a.jpg",
  scryfallUri: "https://scryfall.com/card/m13/72/talrand-sky-summoner",
  artist: "Svetlin Velinov",
  setCode: "m13",
  setName: "Magic 2013",
};

type FakeScryfall = ScryfallClient & { lookups: string[]; searches: string[] };

function fakeScryfall(
  cards: CommanderCard[] = [atraxa, krenko, talrand],
  options: { unavailable?: boolean } = {},
): FakeScryfall {
  const lookups: string[] = [];
  const searches: string[] = [];
  return {
    lookups,
    searches,
    async searchCommanders(query) {
      if (options.unavailable) throw new ScryfallUnavailableError();
      searches.push(query);
      return cards
        .filter((card) => card.name.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 20);
    },
    async cardById(id) {
      if (options.unavailable) throw new ScryfallUnavailableError();
      lookups.push(id);
      return cards.find((card) => card.id === id) ?? null;
    },
  };
}

const USERS = {
  alice: { id: "user-alice", email: "alice@example.com", name: "Alice" },
  bob: { id: "user-bob", email: "bob@example.com", name: "Bob" },
  cara: { id: "user-cara", email: "cara@example.com", name: "Cara" },
} satisfies Record<string, SessionUser>;

/** The hashtag name each test account chose, in the casing its person typed it. */
const HASHTAGS: Record<string, string> = {
  alice: "the_Archivist",
  bob: "goblin",
  cara: "99",
};

/** Reads a test-only header, so tests never touch Better Auth or a database. */
function fakeAccounts(): Accounts {
  const displayNames = new Map(Object.values(USERS).map((user) => [user.id, user.name]));
  const hashtags = new Map(
    Object.values(USERS).map((user) => [user.id, HASHTAGS[user.name.toLowerCase()] ?? ""]),
  );

  function identityOf(userId: string): AccountIdentity | null {
    const displayName = displayNames.get(userId);
    const hashtag = hashtags.get(userId);
    if (!displayName || !hashtag) return null;
    return { displayName, hashtag, accountId: `${displayName}#${hashtag}` };
  }

  function users(): SessionUser[] {
    return Object.values(USERS).map((user) => ({
      ...user,
      name: displayNames.get(user.id) ?? user.name,
    }));
  }

  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      if (!name) return null;
      const user = (USERS as Record<string, SessionUser>)[name];
      if (!user) return null;
      return { ...user, name: displayNames.get(user.id) ?? user.name };
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(users().filter((user) => wanted.has(user.id)).map((user) => [user.id, user]));
    },
    async userByEmail(email) {
      const wanted = email.trim().toLowerCase();
      return users().find((user) => user.email.toLowerCase() === wanted) ?? null;
    },
    async userByAccountId(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return (
        users().find(
          (user) => identityOf(user.id)?.accountId.toLowerCase() === wanted,
        ) ?? null
      );
    },
    async identities(ids) {
      const wanted = new Set(ids);
      const found = new Map<string, AccountIdentity>();
      for (const user of Object.values(USERS)) {
        const identity = identityOf(user.id);
        if (identity && wanted.has(user.id)) found.set(user.id, identity);
      }
      return found;
    },
    async identity(userId) {
      return identityOf(userId);
    },
    async accountIdTaken(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return [...displayNames.keys()].some(
        (userId) => identityOf(userId)?.accountId.toLowerCase() === wanted,
      );
    },
    async rename(userId, displayName, hashtag) {
      const accountId = `${displayName.trim()}#${hashtag.trim()}`;
      const wanted = accountId.toLowerCase();
      const taken = [...displayNames.keys()].some(
        (other) => other !== userId && identityOf(other)?.accountId.toLowerCase() === wanted,
      );
      if (taken) return { ok: false, taken: true };

      displayNames.set(userId, displayName.trim());
      hashtags.set(userId, hashtag.trim());
      const identity = identityOf(userId);
      if (!identity) return { ok: false, taken: true };
      return { ok: true, identity, headers: new Headers() };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return Object.keys(USERS).length;
    },
  };
}

const asUser = (name: keyof typeof USERS) => ({ "x-test-user": name });

function setup(
  options: { scryfall?: ScryfallClient; cards?: CommanderCard[]; accounts?: Accounts } = {},
) {
  const store = createMemoryStore({ now: () => NOW });
  const scryfall = options.scryfall ?? fakeScryfall(options.cards);
  const accounts = options.accounts ?? fakeAccounts();
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    scryfall,
    accounts,
    now: () => NOW,
  });
  return { app, store, scryfall, accounts };
}

function request(app: ReturnType<typeof createApp>, path: string, init: RequestInit = {}) {
  return app.request(path, init);
}

function post(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return request(app, path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function patch(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return request(app, path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function put(app: ReturnType<typeof createApp>, path: string, body: unknown, headers: Record<string, string> = {}) {
  return request(app, path, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;

const owner = (key: string) => ({ "x-owner-key": key });

const fullAccess = (overrides: Partial<AccessResponse> = {}): AccessResponse => ({
  isOwner: false,
  canRecord: false,
  canClaim: false,
  canViewGames: true,
  role: null,
  user: null,
  playerId: null,
  hiddenFromBoard: false,
  deletesAtOnce: false,
  ...overrides,
});

/** A pod name no other pod of this file holds: the label's words, and a number as the hashtag name. */
let podCount = 0;
function uniquePodName(label: string): string {
  podCount += 1;
  return `${label.trim().replace(/\s+/g, "_")}#${podCount}`;
}

async function createPod(
  app: ReturnType<typeof createApp>,
  overrides: Record<string, unknown> = {},
): Promise<CreatePodResponse> {
  const response = await post(app, "/api/pods", {
    name: uniquePodName("Tuesday Pod"),
    tagline: "Games after work",
    isPrivate: false,
    players: [
      { name: "Ana", commanderCardId: atraxa.id },
      { name: "Ben", commanderCardId: krenko.id },
      { name: "Cyd", commanderCardId: null },
    ],
    ...overrides,
  });
  expect(response.status).toBe(201);
  return asJson<CreatePodResponse>(response);
}

async function roster(app: ReturnType<typeof createApp>, podName: string): Promise<PlayerListResponse> {
  const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

function gameBody(players: PlayerListResponse["players"], overrides: Record<string, unknown> = {}) {
  return {
    playedOn: "2027-11-02",
    winnerId: players[0]?.id,
    table: players.slice(0, 3).map((player) => ({
      playerId: player.id,
      commanderCardId: player.commander?.id ?? null,
      turnOneSolRing: false,
    })),
    howWon: "Overrun on turn 8",
    oneSidedness: 4,
    notes: "Good game",
    turnCount: 8,
    bracket: 3,
    ...overrides,
  };
}

describe("pods", () => {
  it("creates a pod and returns an owner key that only its holder can use", async () => {
    const { app, store } = setup();
    const created = await createPod(app);
    const { name: podName } = created.pod;

    expect(created.pod).toMatchObject({
      name: podName,
      tagline: "Games after work",
      isPrivate: false,
    });
    // The name is the one the request asked for, and it is the pod's whole address.
    expect(podName).toMatch(/^Tuesday_Pod#\d+$/);
    expect(created.pod).not.toHaveProperty("slug");
    expect(created.pod.seasonIds).toContain(CURRENT_SEASON);
    expect(created.ownerToken.length).toBeGreaterThan(20);

    // Only the hash is stored.
    const pod = await store.findPodByName(podName);
    expect(pod?.ownerKeyHash).toBe(hashOwnerKey(created.ownerToken));
    expect(pod?.ownerKeyHash).not.toBe(created.ownerToken);
    // The same pod is found under its name in any casing.
    expect((await store.findPodByName(podName.toUpperCase()))?.id).toBe(pod?.id);
    expect(await store.findPodByName("Tuesday_Pod")).toBeNull();

    const lowercased = await asJson<PodResponse>(
      await request(app, `/api/pods/${encodeURIComponent(podName.toLowerCase())}`),
    );
    expect(lowercased.pod.name).toBe(podName);

    const stranger = await asJson<AccessResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}/access`));
    expect(stranger).toEqual(fullAccess());

    const withKey = await asJson<AccessResponse>(
      await request(app, `/api/pods/${encodeURIComponent(podName)}/access`, { headers: owner(created.ownerToken) }),
    );
    expect(withKey).toEqual(fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true }));

    const withWrongKey = await asJson<AccessResponse>(
      await request(app, `/api/pods/${encodeURIComponent(podName)}/access`, { headers: owner("not-the-key") }),
    );
    expect(withWrongKey.isOwner).toBe(false);

    const players = await roster(app, podName);
    const game = gameBody(players.players);

    const missing = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, game);
    expect(missing.status).toBe(401);
    expect((await asJson<ApiError>(missing)).code).toBe("owner_key_required");

    const wrong = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, game, owner("not-the-key"));
    expect(wrong.status).toBe(403);
    expect((await asJson<ApiError>(wrong)).code).toBe("not_owner");

    const saved = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, game, owner(created.ownerToken));
    expect(saved.status).toBe(201);
  });

  it("validates the pod body and names every problem", async () => {
    const { app } = setup();

    const response = await post(app, "/api/pods", {
      name: "   ",
      tagline: "x".repeat(500),
      isPrivate: "yes",
      players: [
        { name: "Ana", commanderCardId: null },
        { name: "ana", commanderCardId: null },
      ],
    });
    expect(response.status).toBe(400);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("invalid");
    expect(Object.keys(error.fields ?? {})).toEqual(
      expect.arrayContaining(["name", "tagline", "isPrivate", "players[1].name"]),
    );

    const tooMany = await post(app, "/api/pods", {
      name: "Crowded_Pod#Pod",
      tagline: null,
      isPrivate: false,
      players: Array.from({ length: 17 }, (_, index) => ({ name: `Player ${index}`, commanderCardId: null })),
    });
    expect(tooMany.status).toBe(400);
    expect((await asJson<ApiError>(tooMany)).fields).toHaveProperty("players");
  });

  it("refuses a name that is not DisplayName#HashtagName, and names the rule it broke", async () => {
    const { app, store } = setup();

    const refused: [string, string][] = [
      ["Tuesday Pod", "Enter the name as DisplayName#HashtagName, like Vitos_Pod#Best."],
      ["#Pod", "Enter the name as DisplayName#HashtagName, like Vitos_Pod#Best."],
      ["Tuesday_Pod#", "Enter the name as DisplayName#HashtagName, like Vitos_Pod#Best."],
      ["Vito's_Pod#Best", "Use only letters, digits, hyphens and underscores before the #."],
      ["Café#Pod", "Use only letters, digits, hyphens and underscores before the #."],
      ["Vitos_Pod#the.Best", "Use only letters, digits, hyphens and underscores after the #."],
      ["Vitos_Pod#Pod; drop table pods; --", "Use only letters, digits, hyphens and underscores after the #."],
      [`${"a".repeat(61)}#Pod`, "Keep the name before the # to 60 characters."],
      [`Vitos_Pod#${"b".repeat(21)}`, "Keep the name after the # to 20 characters."],
    ];
    for (const [name, message] of refused) {
      const response = await post(app, "/api/pods", { name, tagline: null, isPrivate: false, players: [] });
      expect(response.status, name).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.fields?.name, name).toBe(message);
    }

    // Nothing that broke a rule reached the database.
    expect(await store.listPods()).toEqual([]);
  });

  it("keeps a typed space as an underscore, and answers with the name as it is kept", async () => {
    const { app } = setup();

    const response = await post(app, "/api/pods", {
      name: "  Vitos   Pod #  the  Best  ",
      tagline: null,
      isPrivate: false,
      players: [],
    });
    expect(response.status).toBe(201);
    const created = await asJson<CreatePodResponse>(response);
    expect(created.pod.name).toBe("Vitos_Pod#the_Best");

    // The kept name is the pod's address, in any casing and with its # encoded.
    const found = await request(app, `/api/pods/${encodeURIComponent("vitos_pod#the_best")}`);
    expect(found.status).toBe(200);
    expect((await asJson<PodResponse>(found)).pod.name).toBe("Vitos_Pod#the_Best");
  });

  it("refuses a second pod with a name another pod holds, ignoring case", async () => {
    const { app } = setup();
    const first = await createPod(app, { name: "Vitos_Pod#Best" });

    const same = await post(app, "/api/pods", { name: "Vitos_Pod#Best", tagline: null, isPrivate: false, players: [] });
    expect(same.status).toBe(409);
    const error = await asJson<ApiError>(same);
    expect(error.code).toBe("conflict");
    expect(error.fields).toHaveProperty("name");

    const otherCase = await post(app, "/api/pods", {
      name: "vitos_pod#BEST",
      tagline: null,
      isPrivate: false,
      players: [],
    });
    expect(otherCase.status).toBe(409);

    // The first pod is untouched.
    const found = await asJson<PodResponse>(await request(app, `/api/pods/${encodeURIComponent(first.pod.name)}`));
    expect(found.pod.name).toBe("Vitos_Pod#Best");
  });

  it("says whether a name is free, as a visitor types it", async () => {
    const { app } = setup();
    await createPod(app, { name: "Vitos_Pod#Best" });

    const check = async (name: string) =>
      asJson<PodNameCheckResponse>(await request(app, `/api/pod-name?${new URLSearchParams({ name })}`));

    expect(await check("Thursday_Night#Pod")).toEqual({ podName: "Thursday_Night#Pod", available: true });
    // A name may be typed with spaces; the answer names it as it is kept.
    expect(await check(" Thursday Night # Pod ")).toEqual({ podName: "Thursday_Night#Pod", available: true });
    // Taken, in any casing.
    expect(await check("vitos_pod#best")).toEqual({ podName: "vitos_pod#best", available: false });
    expect(await check("Vitos Pod#Best")).toEqual({ podName: "Vitos_Pod#Best", available: false });
    // A name that breaks a rule is not available, and never reaches the database.
    expect(await check("Vitos_Pod")).toEqual({ podName: null, available: false });
    expect(await check("Vito's_Pod#Best")).toEqual({ podName: "Vito's_Pod#Best", available: false });
    expect(await check("")).toEqual({ podName: null, available: false });
    expect(await check("x".repeat(200))).toEqual({ podName: null, available: false });
  });

  it("answers 404, without a lookup, for an address that is not a pod name", async () => {
    const { app } = setup();

    for (const path of ["/api/pods/Tuesday_Pod", "/api/pods/doesnotexist", "/api/pods/Vito's_Pod%23Best", "/api/pods/%E0%A4%A"]) {
      const response = await request(app, path);
      expect(response.status, path).toBe(404);
      expect((await asJson<ApiError>(response)).code).toBe("not_found");
    }
  });

  it("refuses a commander id Scryfall does not know", async () => {
    const { app } = setup();

    const response = await post(app, "/api/pods", {
      name: "Mystery_Pod#Pod",
      tagline: null,
      isPrivate: false,
      players: [{ name: "Ana", commanderCardId: "cmd-nope" }],
    });

    expect(response.status).toBe(400);
    const error = await asJson<ApiError>(response);
    expect(error.fields).toHaveProperty("players[0].commanderCardId");
  });

  it("answers 503 when Scryfall is unavailable while creating a pod", async () => {
    const { app } = setup({ scryfall: fakeScryfall(undefined, { unavailable: true }) });

    const response = await post(app, "/api/pods", {
      name: "Offline_Pod#Pod",
      tagline: null,
      isPrivate: false,
      players: [{ name: "Ana", commanderCardId: atraxa.id }],
    });

    expect(response.status).toBe(503);
    expect((await asJson<ApiError>(response)).code).toBe("scryfall_unavailable");
  });

  it("lists the seasons with games, newest first, and always the current one", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;

    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { playedOn: "2027-05-10" }),
      owner(created.ownerToken),
    );
    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { playedOn: "2027-11-02" }),
      owner(created.ownerToken),
    );

    const pod = await asJson<PodResponse>(await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}`));
    expect(pod.pod.seasonIds).toEqual(["2027-09", "2027-05"]);
  });
});

describe("access and private pods", () => {
  it("keeps a private pod's game log for its owner while its other pages stay public", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const { name: podName } = created.pod;
    const players = (await roster(app, podName)).players;

    await post(
      app,
      `/api/pods/${encodeURIComponent(podName)}/games`,
      gameBody(players),
      owner(created.ownerToken),
    );

    const strangerAccess = await asJson<AccessResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}/access`));
    expect(strangerAccess).toEqual(fullAccess({ canViewGames: false }));

    const ownerAccess = await asJson<AccessResponse>(
      await request(app, `/api/pods/${encodeURIComponent(podName)}/access`, { headers: owner(created.ownerToken) }),
    );
    expect(ownerAccess).toEqual(fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true }));

    const games = await request(app, `/api/pods/${encodeURIComponent(podName)}/games`);
    expect(games.status).toBe(403);
    expect((await asJson<ApiError>(games)).code).toBe("private_games");

    const ownerGames = await request(app, `/api/pods/${encodeURIComponent(podName)}/games`, {
      headers: owner(created.ownerToken),
    });
    expect(ownerGames.status).toBe(200);
    expect((await asJson<GameListResponse>(ownerGames)).games).toHaveLength(1);

    const pod = await request(app, `/api/pods/${encodeURIComponent(podName)}`);
    expect(pod.status).toBe(200);

    const playersResponse = await request(app, `/api/pods/${encodeURIComponent(podName)}/players`);
    expect(playersResponse.status).toBe(200);

    const stats = await request(app, `/api/pods/${encodeURIComponent(podName)}/stats`);
    expect(stats.status).toBe(200);
    const body = await asJson<StatsResponse>(stats);
    expect(body.standings.length).toBe(3);
    expect(body.standings[0]?.player.name).toBe("Ana");
    expect(body.commanders[0]?.commander.id).toBe(atraxa.id);
  });
});

describe("games", () => {
  it("lists a season's games with the most recently recorded first", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    const first = await post(
      app,
      url,
      gameBody(players, { playedOn: "2027-10-05", notes: "first recorded" }),
      owner(created.ownerToken),
    );
    expect(first.status).toBe(201);
    const second = await post(
      app,
      url,
      gameBody(players, { playedOn: "2027-09-20", notes: "second recorded" }),
      owner(created.ownerToken),
    );
    expect(second.status).toBe(201);

    // A game from an older season must not appear in this season.
    await post(
      app,
      url,
      gameBody(players, { playedOn: "2027-02-01", notes: "older season" }),
      owner(created.ownerToken),
    );

    const list = await asJson<GameListResponse>(await request(app, `${url}?season=2027-09`));
    expect(list.games.map((game) => game.notes)).toEqual(["second recorded", "first recorded"]);

    const older = await asJson<GameListResponse>(await request(app, `${url}?season=2027-01`));
    expect(older.games.map((game) => game.notes)).toEqual(["older season"]);

    const current = await asJson<GameListResponse>(await request(app, url));
    expect(current.games.map((game) => game.notes)).toEqual(["second recorded", "first recorded"]);

    const invalid = await request(app, `${url}?season=2027-13`);
    expect(invalid.status).toBe(400);
    expect((await asJson<ApiError>(invalid)).fields).toHaveProperty("season");
  });

  it("keeps the order of recording among the games of one night", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    // Three games of one night, recorded as they ended.
    for (const howWon of ["Goblins first", "Drain second", "Combo third"]) {
      const saved = await post(app, url, gameBody(players, { howWon }), key);
      expect(saved.status).toBe(201);
    }

    const newest = await asJson<GameListResponse>(await request(app, `${url}?sort=newest`));
    expect(newest.games.map((game) => game.howWon)).toEqual(["Combo third", "Drain second", "Goblins first"]);
    const oldest = await asJson<GameListResponse>(await request(app, `${url}?sort=oldest`));
    expect(oldest.games.map((game) => game.howWon)).toEqual(["Goblins first", "Drain second", "Combo third"]);
  });

  it("validates a game body with field-level errors", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    const response = await post(
      app,
      url,
      {
        playedOn: "2027-12-17",
        winnerId: "someone-else",
        table: [{ playerId: players[0]?.id, commanderCardId: null }],
        flavor: ["Not a tag"],
        howWon: "x".repeat(LIMITS.howWon + 1),
        oneSidedness: 9,
        notes: "x".repeat(600),
      },
      owner(created.ownerToken),
    );

    expect(response.status).toBe(400);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("invalid");
    expect(Object.keys(error.fields ?? {})).toEqual(
      expect.arrayContaining([
        "playedOn",
        "winnerId",
        "table",
        "flavor",
        "howWon",
        "oneSidedness",
        "notes",
        "turnCount",
        "bracket",
      ]),
    );

    const unknownPlayer = await post(
      app,
      url,
      gameBody(players, { table: [{ playerId: "not-on-the-roster", commanderCardId: null }] }),
      owner(created.ownerToken),
    );
    expect(unknownPlayer.status).toBe(400);
    expect((await asJson<ApiError>(unknownPlayer)).fields).toHaveProperty("table[0].playerId");

    const duplicate = await post(
      app,
      url,
      gameBody(players, {
        table: [
          { playerId: players[0]?.id, commanderCardId: null },
          { playerId: players[0]?.id, commanderCardId: null },
        ],
        winnerId: players[0]?.id,
      }),
      owner(created.ownerToken),
    );
    expect(duplicate.status).toBe(400);

    // A real calendar date is required, not just the right shape.
    const notADay = await post(
      app,
      url,
      gameBody(players, { playedOn: "2027-02-30" }),
      owner(created.ownerToken),
    );
    expect(notADay.status).toBe(400);
    expect((await asJson<ApiError>(notADay)).fields).toHaveProperty("playedOn");
  });

  it("asks how one-sided the game was of every save and every edit", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    for (const score of [undefined, null, 0, 6, 2.5, "3"]) {
      const response = await post(app, url, gameBody(players, { oneSidedness: score }), key);
      expect(response.status, String(score)).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty("oneSidedness");
    }

    const saved = await post(app, url, gameBody(players, { oneSidedness: 1 }), key);
    expect(saved.status).toBe(201);
    const game = (await asJson<SaveGameResponse>(saved)).game;
    expect(game.oneSidedness).toBe(1);

    const cleared = await patch(
      app,
      `${url}/${game.id}`,
      gameBody(players, { oneSidedness: null }),
      key,
    );
    expect(cleared.status).toBe(400);
    expect((await asJson<ApiError>(cleared)).fields).toHaveProperty("oneSidedness");
  });

  it("saves a turn 1 Sol Ring mark per player and refuses a bad mark or a flavor tag", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    const saved = await post(
      app,
      url,
      gameBody(players, {
        table: [
          { playerId: players[0]?.id, commanderCardId: atraxa.id, turnOneSolRing: true },
          { playerId: players[1]?.id, commanderCardId: krenko.id, turnOneSolRing: false },
          // The mark may be left out, which means false.
          { playerId: players[2]?.id, commanderCardId: null },
        ],
      }),
      key,
    );
    expect(saved.status).toBe(201);
    const record = (await asJson<SaveGameResponse>(saved)).game;
    expect(record.table.map((seat) => seat.playerId)).toEqual([
      players[0]?.id,
      players[1]?.id,
      players[2]?.id,
    ]);
    expect(record.table.map((seat) => seat.turnOneSolRing)).toEqual([true, false, false]);

    // The mark is read back in the game list too.
    const list = await asJson<GameListResponse>(await request(app, url));
    expect(list.games[0]?.table.map((seat) => seat.turnOneSolRing)).toEqual([true, false, false]);

    const badMark = await post(
      app,
      url,
      gameBody(players, {
        table: [
          { playerId: players[0]?.id, commanderCardId: null, turnOneSolRing: "yes" },
          { playerId: players[1]?.id, commanderCardId: null, turnOneSolRing: false },
        ],
      }),
      key,
    );
    expect(badMark.status).toBe(400);
    expect((await asJson<ApiError>(badMark)).fields).toHaveProperty("table[0].turnOneSolRing");

    // A save request no longer accepts flavor tags.
    const flavored = await post(app, url, { ...gameBody(players), flavor: ["Turn 1 Sol Ring"] }, key);
    expect(flavored.status).toBe(400);
    expect((await asJson<ApiError>(flavored)).fields).toHaveProperty("flavor");
  });

  it("saves the table's commanders and updates and deletes a game", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    const saved = await post(app, url, gameBody(players), key);
    expect(saved.status).toBe(201);
    const record = (await asJson<SaveGameResponse>(saved)).game;
    expect(record.table).toHaveLength(3);
    expect(record.table[0]?.commander?.name).toBe(atraxa.name);
    expect(record.table[2]?.commander).toBeNull();
    // A new save no longer carries flavor tags.
    expect(record.flavor).toEqual([]);
    expect(record.table.every((seat) => seat.turnOneSolRing === false)).toBe(true);

    const changed = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games/${record.id}`,
      gameBody(players, {
        playedOn: "2027-12-01",
        winnerId: players[1]?.id,
        table: [
          { playerId: players[1]?.id, commanderCardId: krenko.id, turnOneSolRing: true },
          { playerId: players[2]?.id, commanderCardId: null, turnOneSolRing: false },
        ],
      }),
      key,
    );
    expect(changed.status).toBe(200);
    const updated = (await asJson<SaveGameResponse>(changed)).game;
    expect(updated.id).toBe(record.id);
    expect(updated.playedOn).toBe("2027-12-01");
    expect(updated.winnerId).toBe(players[1]?.id);
    expect(updated.table.map((seat) => seat.playerId)).toEqual([players[1]?.id, players[2]?.id]);
    expect(updated.table.map((seat) => seat.turnOneSolRing)).toEqual([true, false]);
    expect(updated.flavor).toEqual([]);

    const removed = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/games/${record.id}`, {
      method: "DELETE",
      headers: key,
    });
    expect(removed.status).toBe(204);

    const list = await asJson<GameListResponse>(await request(app, url));
    expect(list.games).toHaveLength(0);
  });

  it("answers 404 for games that are not in this pod", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Other Pod") });
    const players = (await roster(app, first.pod.name)).players;

    const saved = await post(
      app,
      `/api/pods/${encodeURIComponent(first.pod.name)}/games`,
      gameBody(players),
      owner(first.ownerToken),
    );
    const game = (await asJson<SaveGameResponse>(saved)).game;

    const strangerPodPatch = await patch(
      app,
      `/api/pods/${encodeURIComponent(second.pod.name)}/games/${game.id}`,
      gameBody(players),
      owner(second.ownerToken),
    );
    expect(strangerPodPatch.status).toBe(404);

    const deleteFromOther = await request(app, `/api/pods/${encodeURIComponent(second.pod.name)}/games/${game.id}`, {
      method: "DELETE",
      headers: owner(second.ownerToken),
    });
    expect(deleteFromOther.status).toBe(404);

    const missing = await request(app, `/api/pods/${encodeURIComponent(first.pod.name)}/games/not-a-uuid`, {
      method: "DELETE",
      headers: owner(first.ownerToken),
    });
    expect(missing.status).toBe(404);
  });
});

describe("players", () => {
  it("adds a player, updates one, and refuses duplicate names ignoring case", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players`;
    const key = owner(created.ownerToken);

    const added = await post(app, url, { name: "  Dee  ", commanderCardId: atraxa.id }, key);
    expect(added.status).toBe(201);
    const player = (await asJson<PlayerResponse>(added)).player;
    expect(player.name).toBe("Dee");
    expect(player.commander).toEqual(atraxa);

    const conflict = await post(app, url, { name: "ana", commanderCardId: null }, key);
    expect(conflict.status).toBe(409);
    expect((await asJson<ApiError>(conflict)).code).toBe("conflict");

    const rename = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${player.id}`,
      { name: "Ben" },
      key,
    );
    expect(rename.status).toBe(409);
    expect((await asJson<ApiError>(rename)).code).toBe("conflict");

    const updated = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${player.id}`,
      { name: "Dee Two", commanderCardId: null },
      key,
    );
    expect(updated.status).toBe(200);
    const body = (await asJson<PlayerResponse>(updated)).player;
    expect(body.name).toBe("Dee Two");
    expect(body.commander).toBeNull();

    const rosterNow = await roster(app, created.pod.name);
    expect(rosterNow.players.map((entry) => entry.name)).toEqual(["Ana", "Ben", "Cyd", "Dee Two"]);
  });

  it("validates a new player and requires the owner key", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players`;

    const invalidName = await post(app, url, { name: "   ", commanderCardId: null }, owner(created.ownerToken));
    expect(invalidName.status).toBe(400);
    expect((await asJson<ApiError>(invalidName)).fields).toHaveProperty("name");

    const anonymous = await post(app, url, { name: "Eve", commanderCardId: null });
    expect(anonymous.status).toBe(401);
  });

  it("answers 404 for players that are not on this pod", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Other Pod") });
    const firstRoster = (await roster(app, first.pod.name)).players;
    const firstPlayer = firstRoster[0];

    const response = await patch(
      app,
      `/api/pods/${encodeURIComponent(second.pod.name)}/players/${firstPlayer?.id}`,
      { name: "Taken over" },
      owner(second.ownerToken),
    );
    expect(response.status).toBe(404);

    const missing = await patch(
      app,
      `/api/pods/${encodeURIComponent(first.pod.name)}/players/not-a-uuid`,
      { name: "Nobody" },
      owner(first.ownerToken),
    );
    expect(missing.status).toBe(404);

    const unknownPod = await request(app, "/api/pods/doesnotexist");
    expect(unknownPod.status).toBe(404);
    expect((await asJson<ApiError>(unknownPod)).code).toBe("not_found");
  });

  it("uses the cached commander on later requests", async () => {
    const { app, scryfall } = setup();
    const fake = scryfall as FakeScryfall;

    await createPod(app);
    expect(fake.lookups).toEqual([atraxa.id, krenko.id]);

    await createPod(app, { name: uniquePodName("Second Pod") });
    // The second pod's commanders come from the cache, not Scryfall.
    expect(fake.lookups).toEqual([atraxa.id, krenko.id]);
  });
});

describe("decks", () => {
  const ana = (players: PlayerListResponse["players"]) => {
    const found = players.find((player) => player.name === "Ana");
    if (!found) throw new Error("missing Ana");
    return found;
  };

  it("keeps a name's decks, tells two builds of one commander apart, and offers them with the roster", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const decksUrl = `/api/pods/${encodeURIComponent(podName)}/players/${ana(players).id}/decks`;

    const goad = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: "Krenko goad" }, key);
    expect(goad.status).toBe(201);
    expect((await asJson<PlayerResponse>(goad)).player.decks.map((deck) => deck.nickname)).toEqual(["Krenko goad"]);

    // Two decks may share a commander when their nicknames differ, but not when they match.
    const plain = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: "Krenko default" }, key);
    expect(plain.status).toBe(201);
    const same = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: "Krenko goad" }, key);
    expect(same.status).toBe(409);
    expect((await asJson<ApiError>(same)).code).toBe("conflict");

    // A nameless deck is one of a kind per commander too, and a blank nickname is no nickname.
    const nameless = await post(app, decksUrl, { commanderCardId: talrand.id, nickname: null }, key);
    expect(nameless.status).toBe(201);
    const namelessAgain = await post(app, decksUrl, { commanderCardId: talrand.id, nickname: "  " }, key);
    expect(namelessAgain.status).toBe(409);

    const listed = await roster(app, podName);
    expect(listed.players.find((player) => player.id === ana(players).id)?.decks).toMatchObject([
      { nickname: "Krenko goad", commander: { id: krenko.id, name: krenko.name } },
      { nickname: "Krenko default", commander: { id: krenko.id } },
      { nickname: null, commander: { id: talrand.id } },
    ]);
    expect(listed.players.find((player) => player.name === "Ben")?.decks).toEqual([]);

    // A nickname can be changed, unless it would match another deck of that commander.
    const plainId = (await asJson<PlayerResponse>(plain)).player.decks[1]?.id;
    const clashingName = await patch(app, `${decksUrl}/${plainId}`, { nickname: "Krenko goad" }, key);
    expect(clashingName.status).toBe(409);
    const renamed = await patch(app, `${decksUrl}/${plainId}`, { nickname: "Krenko, plain" }, key);
    expect(renamed.status).toBe(200);
    expect((await asJson<PlayerResponse>(renamed)).player.decks[1]?.nickname).toBe("Krenko, plain");

    const removed = await request(app, `${decksUrl}/${plainId}`, { method: "DELETE", headers: key });
    expect(removed.status).toBe(204);
    expect((await roster(app, podName)).players.find((player) => player.id === ana(players).id)?.decks).toHaveLength(2);
    const removedAgain = await request(app, `${decksUrl}/${plainId}`, { method: "DELETE", headers: key });
    expect(removedAgain.status).toBe(404);

    // A game still keeps only the commander a seat played with.
    const saved = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, gameBody(players), key);
    expect(saved.status).toBe(201);
    expect((await asJson<SaveGameResponse>(saved)).game.table[0]?.commander?.id).toBe(atraxa.id);
  });

  it("keeps a claimed name's decks on the account's profile, offers them in the pod, and refuses to change them on the pod", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");
    const decksUrl = `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/decks`;

    // A signed-in stranger may not add a deck to a name that is not theirs, nor may an anonymous caller.
    const stranger = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: null }, asUser("bob"));
    expect(stranger.status).toBe(403);
    const anonymous = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: null });
    expect(anonymous.status).toBe(401);

    const token = await makeClaimLink(app, podName, ben.id, owner(created.ownerToken));
    const claimed = await post(
      app,
      `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`,
      {},
      { ...asUser("bob"), ...claimHeader(token) },
    );
    expect(claimed.status).toBe(200);

    // Bob now holds Ben's name. Its decks are the ones Bob keeps on his profile,
    // the same in every pod, so the pod's own routes step aside for everyone.
    const onPod = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: "Goblins" }, asUser("bob"));
    expect(onPod.status).toBe(409);
    expect((await asJson<ApiError>(onPod)).code).toBe("conflict");

    const own = await post(
      app,
      "/api/me/decks",
      { commanderCardId: krenko.id, nickname: "Goblins", link: "https://example.com/goblins" },
      asUser("bob"),
    );
    expect(own.status).toBe(201);
    expect((await asJson<MyDecksResponse>(own)).decks.map((deck) => deck.nickname)).toEqual(["Goblins"]);
    // The roster offers the account's deck under its name, with its link.
    expect((await roster(app, podName)).players.find((player) => player.id === ben.id)?.decks).toMatchObject([
      { nickname: "Goblins", link: "https://example.com/goblins", commander: { id: krenko.id } },
    ]);

    // Whoever holds the pod's invite link may record, but still may not change a claimed name's decks.
    const invited = await post(app, decksUrl, { commanderCardId: atraxa.id, nickname: null }, owner(created.inviteToken));
    expect(invited.status).toBe(409);
  });

  it("refuses a commander Scryfall does not know, a long nickname, and more decks than a name may keep", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const decksUrl = `/api/pods/${encodeURIComponent(podName)}/players/${ana(players).id}/decks`;

    const unknown = await post(app, decksUrl, { commanderCardId: "cmd-nowhere", nickname: null }, key);
    expect(unknown.status).toBe(400);
    expect((await asJson<ApiError>(unknown)).fields).toHaveProperty("commanderCardId");

    const longName = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: "x".repeat(LIMITS.deckNickname + 1) }, key);
    expect(longName.status).toBe(400);
    expect((await asJson<ApiError>(longName)).fields).toHaveProperty("nickname");

    const noCommander = await post(app, decksUrl, { nickname: "No commander" }, key);
    expect(noCommander.status).toBe(400);
    expect((await asJson<ApiError>(noCommander)).fields).toHaveProperty("commanderCardId");

    for (let index = 0; index < LIMITS.decksPerPlayer; index += 1) {
      const added = await post(
        app,
        decksUrl,
        { commanderCardId: [atraxa, krenko, talrand][index % 3]?.id, nickname: `Deck ${index + 1}` },
        key,
      );
      expect(added.status, `deck ${index + 1}`).toBe(201);
    }
    const oneTooMany = await post(app, decksUrl, { commanderCardId: atraxa.id, nickname: "Deck 9" }, key);
    expect(oneTooMany.status).toBe(400);
    expect((await asJson<ApiError>(oneTooMany)).fields).toHaveProperty("body");
  });

  it("answers 404 for decks and names that are not in this pod", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Other Pod") });
    const players = (await roster(app, first.pod.name)).players;
    const anaId = ana(players).id;
    const decksUrl = `/api/pods/${encodeURIComponent(first.pod.name)}/players/${anaId}/decks`;

    const added = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: null }, owner(first.ownerToken));
    const deckId = (await asJson<PlayerResponse>(added)).player.decks[0]?.id;

    // The other pod's key may neither add to this name nor remove its deck, even with this pod's name in the path.
    const foreignAdd = await post(app, decksUrl, { commanderCardId: krenko.id, nickname: null }, owner(second.ownerToken));
    expect(foreignAdd.status).toBe(403);
    const missingDeck = await request(app, `${decksUrl}/00000000-0000-4000-8000-000000000000`, {
      method: "DELETE",
      headers: owner(first.ownerToken),
    });
    expect(missingDeck.status).toBe(404);
    const badId = await request(app, `${decksUrl}/not-a-uuid`, { method: "DELETE", headers: owner(first.ownerToken) });
    expect(badId.status).toBe(404);
    expect(deckId).toBeDefined();

    const strangerName = `/api/pods/${encodeURIComponent(second.pod.name)}/players/${anaId}/decks`;
    const strangerDeck = await request(app, `${strangerName}/${deckId}`, {
      method: "DELETE",
      headers: owner(second.ownerToken),
    });
    expect(strangerDeck.status).toBe(404);
  });

  it("goes with the name when the name is removed", async () => {
    const { app, store } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const cyd = players.find((player) => player.name === "Cyd");
    if (!cyd) throw new Error("missing Cyd");

    const added = await post(
      app,
      `/api/pods/${encodeURIComponent(podName)}/players/${cyd.id}/decks`,
      { commanderCardId: talrand.id, nickname: "Flying tokens" },
      key,
    );
    expect(added.status).toBe(201);

    const removed = await request(app, `/api/pods/${encodeURIComponent(podName)}/players/${cyd.id}`, {
      method: "DELETE",
      headers: key,
    });
    expect(removed.status).toBe(204);

    const pod = await store.findPodByName(podName);
    expect(pod).not.toBeNull();
    expect(await store.listPlayerDecks(pod!.id)).toEqual([]);
  });
});

  describe("my decks", () => {
    it("keeps the account's decks on its profile, for that account alone", async () => {
      const { app } = setup();

      const anonymous = await request(app, "/api/me/decks");
      expect(anonymous.status).toBe(401);
      expect((await request(app, "/api/me/decks", { method: "POST", body: "{}" })).status).toBe(401);

      const empty = await asJson<MyDecksResponse>(await request(app, "/api/me/decks", { headers: asUser("alice") }));
      expect(empty.decks).toEqual([]);

      const first = await post(
        app,
        "/api/me/decks",
        { commanderCardId: krenko.id, nickname: "Krenko goad", link: " https://example.com/goad " },
        asUser("alice"),
      );
      expect(first.status).toBe(201);
      const decks = (await asJson<MyDecksResponse>(first)).decks;
      expect(decks).toHaveLength(1);
      expect(decks[0]).toMatchObject({
        nickname: "Krenko goad",
        link: "https://example.com/goad",
        commander: { id: krenko.id, name: krenko.name },
      });

      // Two decks may share a commander under different nicknames; blank means no nickname, no link.
      const second = await post(
        app,
        "/api/me/decks",
        { commanderCardId: krenko.id, nickname: "Krenko default", link: "" },
        asUser("alice"),
      );
      expect(second.status).toBe(201);
      const same = await post(app, "/api/me/decks", { commanderCardId: krenko.id, nickname: "Krenko goad" }, asUser("alice"));
      expect(same.status).toBe(409);
      const nameless = await post(app, "/api/me/decks", { commanderCardId: talrand.id, nickname: "  " }, asUser("alice"));
      expect(nameless.status).toBe(201);
      const namelessAgain = await post(app, "/api/me/decks", { commanderCardId: talrand.id }, asUser("alice"));
      expect(namelessAgain.status).toBe(409);

      // The profile carries the decks, and another account's profile carries none of them.
      const me = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }));
      expect(me.decks.map((deck) => deck.nickname)).toEqual(["Krenko goad", "Krenko default", null]);
      const bob = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("bob") }));
      expect(bob.decks).toEqual([]);

      // A deck's nickname and link may change; its commander is fixed, and nobody else may reach it.
      const deckId = me.decks[1]?.id;
      if (!deckId) throw new Error("missing deck");
      const renamed = await patch(
        app,
        `/api/me/decks/${deckId}`,
        { nickname: "Krenko, plain", link: "http://example.com/plain" },
        asUser("alice"),
      );
      expect(renamed.status).toBe(200);
      expect((await asJson<MyDecksResponse>(renamed)).decks[1]).toMatchObject({
        id: deckId,
        nickname: "Krenko, plain",
        link: "http://example.com/plain",
        commander: { id: krenko.id },
      });
      const foreign = await request(app, `/api/me/decks/${deckId}`, { method: "DELETE", headers: asUser("bob") });
      expect(foreign.status).toBe(404);
      const clashing = await patch(app, `/api/me/decks/${deckId}`, { nickname: "Krenko goad", link: null }, asUser("alice"));
      expect(clashing.status).toBe(409);

      const removed = await request(app, `/api/me/decks/${deckId}`, { method: "DELETE", headers: asUser("alice") });
      expect(removed.status).toBe(204);
      expect((await asJson<MyDecksResponse>(await request(app, "/api/me/decks", { headers: asUser("alice") }))).decks).toHaveLength(2);
      const removedAgain = await request(app, `/api/me/decks/${deckId}`, { method: "DELETE", headers: asUser("alice") });
      expect(removedAgain.status).toBe(404);
      expect((await request(app, "/api/me/decks/not-a-uuid", { method: "DELETE", headers: asUser("alice") })).status).toBe(404);
    });

    it("refuses a commander Scryfall does not know, a bad link, a long nickname, and more decks than a profile may keep", async () => {
      const { app, store } = setup();

      const unknown = await post(app, "/api/me/decks", { commanderCardId: "cmd-nowhere", nickname: null }, asUser("alice"));
      expect(unknown.status).toBe(400);
      expect((await asJson<ApiError>(unknown)).fields).toEqual({ commanderCardId: "Scryfall does not know this card." });

      const noCommander = await post(app, "/api/me/decks", { nickname: "No commander" }, asUser("alice"));
      expect(noCommander.status).toBe(400);
      expect((await asJson<ApiError>(noCommander)).fields?.commanderCardId).toBe("Choose the deck's commander.");

      const badLink = await post(
        app,
        "/api/me/decks",
        { commanderCardId: krenko.id, nickname: null, link: "javascript:alert(1)" },
        asUser("alice"),
      );
      expect(badLink.status).toBe(400);
      expect((await asJson<ApiError>(badLink)).fields?.link).toBe("Use a web address that starts with http:// or https://.");
      const notALink = await post(app, "/api/me/decks", { commanderCardId: krenko.id, nickname: null, link: 42 }, asUser("alice"));
      expect(notALink.status).toBe(400);
      expect((await asJson<ApiError>(notALink)).fields?.link).toBe("Use text or null.");
      const longLink = await post(
        app,
        "/api/me/decks",
        { commanderCardId: krenko.id, nickname: null, link: `https://example.com/${"x".repeat(LIMITS.deckLink)}` },
        asUser("alice"),
      );
      expect(longLink.status).toBe(400);
      expect((await asJson<ApiError>(longLink)).fields?.link).toBe(`Use at most ${LIMITS.deckLink} characters.`);

      const longName = await post(
        app,
        "/api/me/decks",
        { commanderCardId: krenko.id, nickname: "x".repeat(LIMITS.deckNickname + 1) },
        asUser("alice"),
      );
      expect(longName.status).toBe(400);
      expect((await asJson<ApiError>(longName)).fields?.nickname).toBe(`Use at most ${LIMITS.deckNickname} characters.`);

      for (let index = 0; index < LIMITS.decksPerPlayer; index += 1) {
        const added = await post(app, "/api/me/decks", { commanderCardId: krenko.id, nickname: `Deck ${index}` }, asUser("alice"));
        expect(added.status).toBe(201);
      }
      const oneTooMany = await post(
        app,
        "/api/me/decks",
        { commanderCardId: atraxa.id, nickname: "Deck 9" },
        asUser("alice"),
      );
      expect(oneTooMany.status).toBe(400);
      expect((await asJson<ApiError>(oneTooMany)).fields?.body).toMatch(/most one profile can/);
      expect(await store.listAccountDecks("user-alice")).toHaveLength(LIMITS.decksPerPlayer);
    });
  });

  describe("my performance", () => {
    it("counts the account's record over every pod by season and by commander, with how fast and how cleanly it wins", async () => {
      const { app } = setup();
      const created = await createPod(app);
      const podName = created.pod.name;
      const players = (await roster(app, podName)).players;
      const ana = players[0];
      const ben = players[1];
      if (!ana || !ben) throw new Error("missing players");
      const token = await makeClaimLink(app, podName, ana.id, owner(created.ownerToken));
      const claimed = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ana.id}/claim`, {}, {
        ...asUser("alice"),
        ...claimHeader(token),
      });
      expect(claimed.status).toBe(200);

      // Three games in the current season and one in the last, all with Ana at the table.
      const games = `/api/pods/${encodeURIComponent(podName)}/games`;
      const seats = (commanderCardId: string | null, solRing: boolean) => [
        { playerId: ana.id, commanderCardId, turnOneSolRing: solRing },
        { playerId: ben.id, commanderCardId: krenko.id, turnOneSolRing: false },
      ];
      await post(app, games, gameBody(players, { winnerId: ana.id, table: seats(atraxa.id, true), turnCount: 9, oneSidedness: 2 }), owner(created.ownerToken));
      await post(app, games, gameBody(players, { winnerId: ben.id, table: seats(talrand.id, false), turnCount: 12, oneSidedness: 4 }), owner(created.ownerToken));
      await post(app, games, gameBody(players, { winnerId: ana.id, table: seats(atraxa.id, false), turnCount: 7, oneSidedness: 5 }), owner(created.ownerToken));
      await post(
        app,
        games,
        gameBody(players, { playedOn: "2027-05-20", winnerId: ana.id, table: seats(atraxa.id, true), turnCount: 10, oneSidedness: 3 }),
        owner(created.ownerToken),
      );
      // A game Ana did not sit down for changes nothing.
      await post(app, games, gameBody(players, { winnerId: ben.id, table: [{ playerId: ben.id, commanderCardId: krenko.id, turnOneSolRing: false }] }), owner(created.ownerToken));

      const me = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }));
      expect(me.totals).toEqual({ games: 4, wins: 3, rate: 0.75 });
      expect(me.performance.seasons).toEqual([
        { seasonId: "2027-09", games: 3, wins: 2, rate: 2 / 3 },
        { seasonId: "2027-05", games: 1, wins: 1, rate: 1 },
      ]);
      expect(me.performance.commanders).toEqual([
        expect.objectContaining({ commander: expect.objectContaining({ id: atraxa.id }), games: 3, wins: 3, rate: 1, winTurn: (9 + 7 + 10) / 3, winOneSidedness: (2 + 5 + 3) / 3 }),
        expect.objectContaining({ commander: expect.objectContaining({ id: talrand.id }), games: 1, wins: 0, rate: 0, winTurn: null, winOneSidedness: null }),
      ]);
      expect(me.performance.solRings).toBe(2);
      // Won, lost, won, won: the longest run is two in a row.
      expect(me.performance.longestWinRun).toBe(2);
      expect(me.performance.winTurn).toBeCloseTo((9 + 7 + 10) / 3, 10);
      expect(me.performance.winOneSidedness).toBeCloseTo((2 + 5 + 3) / 3, 10);

      // An account with no games has empty performance, never missing figures.
      const cara = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("cara") }));
      expect(cara.performance).toEqual({
        seasons: [],
        commanders: [],
        solRings: 0,
        longestWinRun: 0,
        winTurn: null,
        winOneSidedness: null,
      });
    });

    it("answers the extended statistics with the trophies the account earned in each pod", async () => {
      const { app } = setup();
      const created = await createPod(app);
      const podName = created.pod.name;
      const players = (await roster(app, podName)).players;
      const ana = players[0];
      if (!ana) throw new Error("missing Ana");
      const token = await makeClaimLink(app, podName, ana.id, owner(created.ownerToken));
      await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ana.id}/claim`, {}, {
        ...asUser("alice"),
        ...claimHeader(token),
      });
      await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, gameBody(players), owner(created.ownerToken));

      const anonymous = await request(app, "/api/me/stats");
      expect(anonymous.status).toBe(401);

      const body = await asJson<MyStatsResponse>(await request(app, "/api/me/stats", { headers: asUser("alice") }));
      expect(body.totals).toEqual({ games: 1, wins: 1, rate: 1 });
      expect(body.performance.commanders.map((entry) => entry.commander.id)).toEqual([atraxa.id]);
      expect(body.trophies).toHaveLength(1);
      expect(body.trophies[0]?.podName).toBe(podName);
      expect(body.trophies[0]?.awards.length).toBeGreaterThan(0);
      expect(body.trophies[0]?.awards.every((award) => award.owner === "player" && award.playerId === ana.id)).toBe(true);

      const cara = await asJson<MyStatsResponse>(await request(app, "/api/me/stats", { headers: asUser("cara") }));
      expect(cara.trophies).toEqual([]);
    });
  });

describe("saving a game twice", () => {
  it("returns the first game for a repeated key instead of saving a copy", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const headers = { ...owner(created.ownerToken), "x-idempotency-key": "save-abc-123" };

    const first = await post(app, url, gameBody(players), headers);
    expect(first.status).toBe(201);
    const firstGame = (await asJson<SaveGameResponse>(first)).game;

    // A retry with the same key, even with a different body, is not saved again.
    const replay = await post(app, url, gameBody(players, { notes: "retry body" }), headers);
    expect(replay.status).toBe(200);
    const replayed = (await asJson<SaveGameResponse>(replay)).game;
    expect(replayed.id).toBe(firstGame.id);
    expect(replayed.notes).toBe(firstGame.notes);

    // The key itself never appears in a response.
    const raw = await post(app, url, gameBody(players), headers);
    expect(raw.status).toBe(200);
    expect(await raw.text()).not.toContain("save-abc-123");

    const list = await asJson<GameListResponse>(await request(app, url));
    expect(list.games).toHaveLength(1);

    // A different key, or no key at all, saves a new game.
    const otherKey = await post(app, url, gameBody(players), {
      ...owner(created.ownerToken),
      "x-idempotency-key": "save-def-456",
    });
    expect(otherKey.status).toBe(201);
    const withoutKey = await post(app, url, gameBody(players), owner(created.ownerToken));
    expect(withoutKey.status).toBe(201);

    const after = await asJson<GameListResponse>(await request(app, url));
    expect(after.games).toHaveLength(3);
  });

  it("saves one game when two requests with the same key arrive together", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const headers = { ...owner(created.ownerToken), "x-idempotency-key": "simultaneous-1" };

    const [first, second] = await Promise.all([
      post(app, url, gameBody(players), headers),
      post(app, url, gameBody(players), headers),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 201]);

    const games = await Promise.all([
      asJson<SaveGameResponse>(first),
      asJson<SaveGameResponse>(second),
    ]);
    expect(games[0].game.id).toBe(games[1].game.id);

    const list = await asJson<GameListResponse>(await request(app, url));
    expect(list.games).toHaveLength(1);
  });

  it("rejects keys that are too short, too long or contain other characters", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    for (const key of ["short", "x".repeat(65), "has spaces", "bad/slash", "key.with.dot"]) {
      const response = await post(app, url, gameBody(players), {
        ...owner(created.ownerToken),
        "x-idempotency-key": key,
      });
      expect(response.status).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("invalid");
      expect(error.fields).toHaveProperty("idempotencyKey");
    }

    const list = await asJson<GameListResponse>(await request(app, url));
    expect(list.games).toHaveLength(0);
  });

  it("accepts the shortest and longest allowed keys", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    for (const key of ["abcdefgh", "a".repeat(64)]) {
      const response = await post(app, url, gameBody(players), {
        ...owner(created.ownerToken),
        "x-idempotency-key": key,
      });
      expect(response.status).toBe(201);
    }
  });
});

describe("pod settings", () => {
  it("updates the name, tagline and privacy for the owner", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const key = owner(created.ownerToken);

    const changed = await patch(
      app,
      url,
      { name: "  Renamed Pod # Pod  ", tagline: "  New tagline  ", isPrivate: true },
      key,
    );
    expect(changed.status).toBe(200);
    const updated = (await asJson<PodResponse>(changed)).pod;
    expect(updated).toMatchObject({
      name: "Renamed_Pod#Pod",
      tagline: "New tagline",
      isPrivate: true,
    });

    // The owner key did not change, and it works at the new address; the old
    // one is nobody's now.
    const newUrl = `/api/pods/${encodeURIComponent(updated.name)}`;
    const access = await asJson<AccessResponse>(await request(app, `${newUrl}/access`, { headers: key }));
    expect(access).toEqual(fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true }));
    expect((await request(app, `${url}/access`, { headers: key })).status).toBe(404);

    // An empty or null tagline removes it.
    for (const tagline of ["", "   ", null]) {
      const cleared = await patch(app, newUrl, { tagline }, key);
      expect(cleared.status).toBe(200);
      expect((await asJson<PodResponse>(cleared)).pod.tagline).toBeNull();
    }

    // A new pod keeps GMT+00 until its owner picks a locality, which is saved
    // as the runtime spells the place's name.
    expect(created.pod.timeZone).toBe("UTC");
    const moved = await patch(app, newUrl, { timeZone: " europe/amsterdam " }, key);
    expect(moved.status).toBe(200);
    expect((await asJson<PodResponse>(moved)).pod.timeZone).toBe("Europe/Amsterdam");

    // Updating only the privacy leaves the other fields alone.
    const publicAgain = await patch(app, newUrl, { isPrivate: false }, key);
    expect(publicAgain.status).toBe(200);
    const current = (await asJson<PodResponse>(publicAgain)).pod;
    expect(current).toMatchObject({
      name: "Renamed_Pod#Pod",
      tagline: null,
      isPrivate: false,
      timeZone: "Europe/Amsterdam",
    });

    const fetched = await asJson<PodResponse>(await request(app, newUrl));
    expect(fetched.pod).toEqual(current);

    // A name an engine spells the older way is saved as the clock it keeps.
    const older = await patch(app, newUrl, { timeZone: "Europe/Kiev" }, key);
    expect(older.status).toBe(200);
    expect((await asJson<PodResponse>(older)).pod.timeZone).toBe("Europe/Kyiv");
  });

  it("refuses to rename a pod to a name another pod holds, ignoring case", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(first.pod.name)}`;
    const key = owner(first.ownerToken);

    for (const name of [second.pod.name, second.pod.name.toLowerCase()]) {
      const response = await patch(app, url, { name }, key);
      expect(response.status).toBe(409);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("conflict");
      expect(error.fields).toHaveProperty("name");
    }

    // The pod keeps its own name: renaming a pod to the name it already has is not a conflict.
    const same = await patch(app, url, { name: first.pod.name }, key);
    expect(same.status).toBe(200);
    expect((await asJson<PodResponse>(same)).pod.name).toBe(first.pod.name);
    expect((await asJson<PodResponse>(await request(app, url))).pod.name).toBe(first.pod.name);
  });

  it("validates the update and requires the owner key", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const key = owner(created.ownerToken);

    const empty = await patch(app, url, {}, key);
    expect(empty.status).toBe(400);
    expect((await asJson<ApiError>(empty)).fields).toHaveProperty("body");

    const badBodies: Record<string, unknown>[] = [
      { name: "   " },
      { name: "Tuesday Pod" },
      { name: `${"x".repeat(61)}#Pod` },
      { name: "Vito's_Pod#Pod" },
      { tagline: "x".repeat(121) },
      { tagline: 5 },
      { isPrivate: "yes" },
      // A locality must be a place from the list: not a made-up name, a bare
      // offset or a number.
      { timeZone: "Mars/Olympus" },
      { timeZone: "+02:00" },
      { timeZone: 5 },
    ];
    for (const body of badBodies) {
      const response = await patch(app, url, body, key);
      expect(response.status).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("invalid");
      expect(Object.keys(error.fields ?? {})).toHaveLength(1);
    }

    const anonymous = await patch(app, url, { name: "No_Key#Pod" });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("owner_key_required");

    const wrongKey = await patch(app, url, { name: "Wrong_Key#Pod" }, owner("not-the-key"));
    expect(wrongKey.status).toBe(403);
    expect((await asJson<ApiError>(wrongKey)).code).toBe("not_owner");

    const unknownPod = await patch(app, "/api/pods/Nowhere_Pod%23Pod", { name: "Nowhere_Pod#Pod" }, key);
    expect(unknownPod.status).toBe(404);
  });
});

describe("removing a player", () => {
  it("deletes a player who has never been seated in a game", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players`;
    const key = owner(created.ownerToken);

    const added = await post(app, url, { name: "Dee", commanderCardId: null }, key);
    const player = (await asJson<PlayerResponse>(added)).player;

    const removed = await request(app, `${url}/${player.id}`, { method: "DELETE", headers: key });
    expect(removed.status).toBe(204);

    const rosterNow = await roster(app, created.pod.name);
    expect(rosterNow.players.map((entry) => entry.name)).toEqual(["Ana", "Ben", "Cyd"]);
  });

  it("refuses to delete a player who has played games", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const key = owner(created.ownerToken);
    const players = (await roster(app, created.pod.name)).players;

    const saved = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players),
      key,
    );
    expect(saved.status).toBe(201);

    const response = await request(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${players[0]?.id}`,
      { method: "DELETE", headers: key },
    );
    expect(response.status).toBe(409);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("conflict");
    expect(error.error.toLowerCase()).toContain("games");
    expect(error.error.toLowerCase()).toContain("renamed");

    const rosterNow = await roster(app, created.pod.name);
    expect(rosterNow.players).toHaveLength(3);
  });

  it("answers 404 for unknown or foreign players and requires the owner key", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Other Pod") });
    const firstRoster = (await roster(app, first.pod.name)).players;
    const firstPlayer = firstRoster[0];

    const anonymous = await request(
      app,
      `/api/pods/${encodeURIComponent(first.pod.name)}/players/${firstPlayer?.id}`,
      { method: "DELETE" },
    );
    expect(anonymous.status).toBe(401);

    const unknownId = await request(
      app,
      `/api/pods/${encodeURIComponent(first.pod.name)}/players/00000000-0000-4000-8000-000000000000`,
      { method: "DELETE", headers: owner(first.ownerToken) },
    );
    expect(unknownId.status).toBe(404);

    const foreign = await request(
      app,
      `/api/pods/${encodeURIComponent(second.pod.name)}/players/${firstPlayer?.id}`,
      { method: "DELETE", headers: owner(second.ownerToken) },
    );
    expect(foreign.status).toBe(404);

    const unknownPod = await request(app, "/api/pods/doesnotexist/players/00000000-0000-4000-8000-000000000000", {
      method: "DELETE",
      headers: owner(first.ownerToken),
    });
    expect(unknownPod.status).toBe(404);
  });
});

describe("commander search", () => {
  it("returns matching commanders from Scryfall", async () => {
    const { app, scryfall } = setup();
    const fake = scryfall as FakeScryfall;

    const response = await request(app, `/api/commanders/search?q=${encodeURIComponent("krenko")}`);
    expect(response.status).toBe(200);
    const body = await asJson<CommanderSearchResponse>(response);
    expect(body.cards).toEqual([krenko]);
    expect(fake.searches).toEqual(["krenko"]);
  });

  it("answers an empty list when nothing matches", async () => {
    const { app } = setup();

    const response = await request(app, "/api/commanders/search?q=zzzz");
    expect(response.status).toBe(200);
    expect(await asJson<CommanderSearchResponse>(response)).toEqual({ cards: [] });
  });

  it("rejects empty, too-short and too-long queries", async () => {
    const { app } = setup();

    for (const query of ["", "a", "x".repeat(101)]) {
      const response = await request(app, `/api/commanders/search?q=${encodeURIComponent(query)}`);
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty("q");
    }
  });

  it("answers 503 when Scryfall fails", async () => {
    const { app } = setup({ scryfall: fakeScryfall(undefined, { unavailable: true }) });

    const response = await request(app, "/api/commanders/search?q=atraxa");
    expect(response.status).toBe(503);
    expect((await asJson<ApiError>(response)).code).toBe("scryfall_unavailable");
  });
});

describe("unknown resources", () => {
  it("answers 404 for an unknown pod", async () => {
    const { app } = setup();

    for (const path of [
      "/api/pods/nope",
      "/api/pods/nope/players",
      "/api/pods/nope/access",
      "/api/pods/nope/stats",
      "/api/pods/nope/games",
    ]) {
      const response = await request(app, path);
      expect(response.status).toBe(404);
    }
  });
});

async function makeClaimLink(
  app: ReturnType<typeof createApp>,
  podName: string,
  playerId: string,
  key: Record<string, string>,
): Promise<string> {
  const response = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${playerId}/claim-link`, {}, key);
  expect(response.status).toBe(200);
  return (await asJson<ClaimLinkResponse>(response)).claimToken;
}

const claimHeader = (token: string) => ({ "x-claim-token": token });

async function accessAs(
  app: ReturnType<typeof createApp>,
  podName: string,
  user: keyof typeof USERS,
): Promise<AccessResponse> {
  const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/access`, { headers: asUser(user) });
  expect(response.status).toBe(200);
  return asJson<AccessResponse>(response);
}

describe("turn count", () => {
  it("requires a whole number within the limits on save and edit", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    for (const value of [undefined, 0, 100, 4.5, "8", null]) {
      const body: Record<string, unknown> = gameBody(players);
      if (value === undefined) delete body.turnCount;
      else body.turnCount = value;

      const response = await post(app, url, body, key);
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty("turnCount");
    }

    const saved = await post(app, url, gameBody(players, { turnCount: 99 }), key);
    expect(saved.status).toBe(201);
    const game = (await asJson<SaveGameResponse>(saved)).game;
    expect(game.turnCount).toBe(99);

    const withoutTurn = gameBody(players) as Record<string, unknown>;
    delete withoutTurn.turnCount;
    const badEdit = await patch(app, `/api/pods/${encodeURIComponent(created.pod.name)}/games/${game.id}`, withoutTurn, key);
    expect(badEdit.status).toBe(400);
    expect((await asJson<ApiError>(badEdit)).fields).toHaveProperty("turnCount");

    const edited = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games/${game.id}`,
      gameBody(players, { turnCount: 3 }),
      key,
    );
    expect(edited.status).toBe(200);
    expect((await asJson<SaveGameResponse>(edited)).game.turnCount).toBe(3);
  });
});

describe("how it was won", () => {
  it("keeps a short paragraph, up to the limit, and refuses one character more", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    const atLimit = await post(app, url, gameBody(players, { howWon: "x".repeat(LIMITS.howWon) }), key);
    expect(atLimit.status).toBe(201);
    expect((await asJson<SaveGameResponse>(atLimit)).game.howWon).toHaveLength(LIMITS.howWon);

    const over = await post(app, url, gameBody(players, { howWon: "x".repeat(LIMITS.howWon + 1) }), key);
    expect(over.status).toBe(400);
    expect((await asJson<ApiError>(over)).fields).toHaveProperty("howWon");
  });
});

describe("signed-in roles", () => {
  it("attaches an account as owner with the owner key and a session", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const ownerUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/owner`;
    const key = owner(created.ownerToken);

    const noSession = await post(app, ownerUrl, {}, key);
    expect(noSession.status).toBe(401);
    expect((await asJson<ApiError>(noSession)).code).toBe("sign_in_required");

    const noKey = await post(app, ownerUrl, {}, asUser("alice"));
    expect(noKey.status).toBe(401);
    expect((await asJson<ApiError>(noKey)).code).toBe("owner_key_required");

    const wrongKey = await post(app, ownerUrl, {}, { ...owner("not-the-key"), ...asUser("alice") });
    expect(wrongKey.status).toBe(403);
    expect((await asJson<ApiError>(wrongKey)).code).toBe("not_owner");

    const attached = await post(app, ownerUrl, {}, { ...key, ...asUser("alice") });
    expect(attached.status).toBe(200);
    expect(await asJson<AccessResponse>(attached)).toEqual(
      fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true, role: "owner", user: USERS.alice }),
    );

    // Attaching again changes nothing.
    const again = await post(app, ownerUrl, {}, { ...key, ...asUser("alice") });
    expect(again.status).toBe(200);
    expect(await asJson<AccessResponse>(again)).toEqual(
      fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true, role: "owner", user: USERS.alice }),
    );

    // The session alone is enough now, and a signed-in non-owner is refused.
    const renamed = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}`,
      { name: "Renamed_By_Owner#Pod" },
      asUser("alice"),
    );
    expect(renamed.status).toBe(200);

    // The pod lives at its new name from now on.
    const renamedUrl = `/api/pods/${encodeURIComponent("Renamed_By_Owner#Pod")}`;
    const denied = await patch(app, renamedUrl, { name: "No#Pod" }, asUser("bob"));
    expect(denied.status).toBe(403);
    expect((await asJson<ApiError>(denied)).code).toBe("not_allowed");

    expect(await accessAs(app, "Renamed_By_Owner#Pod", "bob")).toEqual(
      fullAccess({ user: USERS.bob }),
    );
  });

  it("lets a member see a private pod but not record until made a recorder", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const gamesUrl = `/api/pods/${encodeURIComponent(podName)}/games`;
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");

    // Alice owns the pod; Bob claims Ben and joins as a member.
    await post(app, `/api/pods/${encodeURIComponent(podName)}/owner`, {}, { ...key, ...asUser("alice") });
    const token = await makeClaimLink(app, podName, ben.id, key);
    const claimed = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`, {}, {
      ...asUser("bob"),
      ...claimHeader(token),
    });
    expect(claimed.status).toBe(200);

    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canClaim: true, canViewGames: true, role: "member", user: USERS.bob, playerId: ben.id }),
    );
    expect(await accessAs(app, podName, "cara")).toEqual(
      fullAccess({ canViewGames: false, user: USERS.cara }),
    );

    expect((await request(app, gamesUrl, { headers: asUser("bob") })).status).toBe(200);

    const blocked = await post(app, gamesUrl, gameBody(players), asUser("bob"));
    expect(blocked.status).toBe(403);
    expect((await asJson<ApiError>(blocked)).code).toBe("not_allowed");

    const promoted = await put(
      app,
      `/api/pods/${encodeURIComponent(podName)}/members/${USERS.bob.id}`,
      { role: "recorder" },
      asUser("alice"),
    );
    expect(promoted.status).toBe(200);
    expect((await asJson<{ member: { role: string } }>(promoted)).member.role).toBe("recorder");

    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canRecord: true, canClaim: true, canViewGames: true, role: "recorder", user: USERS.bob, playerId: ben.id }),
    );
    const savedByRecorder = await post(app, gamesUrl, gameBody(players), asUser("bob"));
    expect(savedByRecorder.status).toBe(201);

    // Wrong key without a session keeps the old answer.
    const wrongKey = await post(app, gamesUrl, gameBody(players), owner("not-the-key"));
    expect(wrongKey.status).toBe(403);
    expect((await asJson<ApiError>(wrongKey)).code).toBe("not_owner");

    // Removing the membership leaves the claimed name but closes the private log.
    const removed = await request(app, `/api/pods/${encodeURIComponent(podName)}/members/${USERS.bob.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(removed.status).toBe(204);

    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canViewGames: false, user: USERS.bob, playerId: ben.id }),
    );
    const hidden = await request(app, gamesUrl, { headers: asUser("bob") });
    expect(hidden.status).toBe(403);
    expect((await asJson<ApiError>(hidden)).code).toBe("private_games");
  });
});

describe("claiming a name", () => {
  it("links the name from a personal link and joins the pod", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");
    const claimUrl = `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`;

    const firstToken = await makeClaimLink(app, podName, ben.id, key);

    const status = await request(app, claimUrl, { headers: claimHeader(firstToken) });
    expect(status.status).toBe(200);
    expect(await asJson<ClaimStatusResponse>(status)).toMatchObject({
      claimed: false,
      claimedByYou: false,
      player: { id: ben.id, claimed: false },
    });

    const anonymous = await post(app, claimUrl, {}, claimHeader(firstToken));
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("sign_in_required");

    const claimedResponse = await post(app, claimUrl, {}, {
      ...asUser("bob"),
      ...claimHeader(firstToken),
    });
    expect(claimedResponse.status).toBe(200);
    expect((await asJson<PlayerResponse>(claimedResponse)).player).toMatchObject({
      id: ben.id,
      name: "Ben",
      claimed: true,
    });

    // The link is used up once the name is linked.
    const reused = await request(app, claimUrl, {
      headers: { ...asUser("bob"), ...claimHeader(firstToken) },
    });
    expect(reused.status).toBe(403);
    expect((await asJson<ApiError>(reused)).code).toBe("invalid_claim_link");

    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canClaim: true, role: "member", user: USERS.bob, playerId: ben.id }),
    );
    const rosterNow = await roster(app, podName);
    expect(rosterNow.players.find((player) => player.id === ben.id)?.claimed).toBe(true);

    // A fresh link still works for status, and the same account claims nothing new.
    const secondToken = await makeClaimLink(app, podName, ben.id, key);
    const bobStatus = await request(app, claimUrl, {
      headers: { ...asUser("bob"), ...claimHeader(secondToken) },
    });
    expect(await asJson<ClaimStatusResponse>(bobStatus)).toMatchObject({
      claimed: true,
      claimedByYou: true,
    });
    const aliceStatus = await request(app, claimUrl, {
      headers: { ...asUser("alice"), ...claimHeader(secondToken) },
    });
    expect(await asJson<ClaimStatusResponse>(aliceStatus)).toMatchObject({
      claimed: true,
      claimedByYou: false,
    });

    const sameAccount = await post(app, claimUrl, {}, {
      ...asUser("bob"),
      ...claimHeader(secondToken),
    });
    expect(sameAccount.status).toBe(200);
    expect((await asJson<PlayerResponse>(sameAccount)).player.claimed).toBe(true);

    // Another account can't take the name.
    const thirdToken = await makeClaimLink(app, podName, ben.id, key);
    const taken = await post(app, claimUrl, {}, {
      ...asUser("alice"),
      ...claimHeader(thirdToken),
    });
    expect(taken.status).toBe(409);
    expect((await asJson<ApiError>(taken)).code).toBe("conflict");

    // Bob already has Ben, so he can't claim a second name.
    const cyd = players.find((player) => player.name === "Cyd");
    if (!cyd) throw new Error("missing Cyd");
    const cydLine = await makeClaimLink(app, podName, cyd.id, key);
    const secondName = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${cyd.id}/claim`, {}, {
      ...asUser("bob"),
      ...claimHeader(cydLine),
    });
    expect(secondName.status).toBe(409);
    expect((await asJson<ApiError>(secondName)).code).toBe("conflict");

    // Unlinking clears the account but keeps Bob's membership.
    const unlinked = await request(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim-link`, {
      method: "DELETE",
      headers: key,
    });
    expect(unlinked.status).toBe(204);
    const rosterAfter = await roster(app, podName);
    expect(rosterAfter.players.find((player) => player.id === ben.id)?.claimed).toBe(false);
    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canClaim: true, role: "member", user: USERS.bob }),
    );

    // The name is free again.
    const fourthToken = await makeClaimLink(app, podName, ben.id, key);
    const nowAlice = await post(app, claimUrl, {}, {
      ...asUser("alice"),
      ...claimHeader(fourthToken),
    });
    expect(nowAlice.status).toBe(200);
    expect((await asJson<PlayerResponse>(nowAlice)).player.claimed).toBe(true);
  });

  it("refuses missing and bad links, and keeps the token out of other answers", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");
    const claimUrl = `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`;

    const missing = await request(app, claimUrl);
    expect(missing.status).toBe(403);
    expect((await asJson<ApiError>(missing)).code).toBe("invalid_claim_link");

    const token = await makeClaimLink(app, podName, ben.id, key);
    const wrong = await request(app, claimUrl, { headers: claimHeader("not-the-token") });
    expect(wrong.status).toBe(403);
    expect((await asJson<ApiError>(wrong)).code).toBe("invalid_claim_link");

    const unknownPlayer = await request(
      app,
      `/api/pods/${encodeURIComponent(podName)}/players/00000000-0000-4000-8000-000000000000/claim`,
      { headers: claimHeader(token) },
    );
    expect(unknownPlayer.status).toBe(404);

    // Making a new link replaces the old one.
    const replacement = await makeClaimLink(app, podName, ben.id, key);
    const oldLink = await request(app, claimUrl, { headers: claimHeader(token) });
    expect(oldLink.status).toBe(403);
    const newLink = await request(app, claimUrl, { headers: claimHeader(replacement) });
    expect(newLink.status).toBe(200);

    // The token is shown only when the link is made.
    const rosterResponse = await request(app, `/api/pods/${encodeURIComponent(podName)}/players`);
    expect(await rosterResponse.text()).not.toContain(replacement);
    const statusResponse = await request(app, claimUrl, { headers: claimHeader(replacement) });
    const statusText = await statusResponse.text();
    expect(statusText).not.toContain(replacement);

    // Only an owner makes, replaces or removes links.
    const noKey = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim-link`, {});
    expect(noKey.status).toBe(401);
    expect((await asJson<ApiError>(noKey)).code).toBe("owner_key_required");

    const member = await post(
      app,
      `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim-link`,
      {},
      asUser("bob"),
    );
    expect(member.status).toBe(403);
    expect((await asJson<ApiError>(member)).code).toBe("not_allowed");

    const memberDelete = await request(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim-link`, {
      method: "DELETE",
      headers: asUser("bob"),
    });
    expect(memberDelete.status).toBe(403);
  });
});

describe("the invite link", () => {
  it("lets whoever holds it record and claim, but never own the pod", async () => {
    const { app, store } = setup();
    const created = await createPod(app, { claimedPlayerIndex: 0 });
    const podName = created.pod.name;
    const podUrl = `/api/pods/${encodeURIComponent(podName)}`;

    // Two keys, two hashes, and neither key stored.
    expect(created.inviteToken.length).toBeGreaterThan(20);
    expect(created.inviteToken).not.toBe(created.ownerToken);
    const pod = await store.findPodByName(podName);
    expect(pod?.inviteKeyHash).toBe(hashOwnerKey(created.inviteToken));
    expect(pod?.ownerKeyHash).toBe(hashOwnerKey(created.ownerToken));

    // The creator's mark is on the first name alone.
    const players = (await roster(app, podName)).players;
    expect(players.map((player) => player.creator)).toEqual([true, false, false]);

    const invite = owner(created.inviteToken);
    expect(await asJson<AccessResponse>(await request(app, `${podUrl}/access`, { headers: invite }))).toEqual(
      fullAccess({ canRecord: true, canClaim: true }),
    );
    expect(
      await asJson<AccessResponse>(await request(app, `${podUrl}/access`, { headers: owner(created.ownerToken) })),
    ).toEqual(fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true }));

    // The invite key records a game and adds a player...
    const saved = await post(app, `${podUrl}/games`, gameBody(players), invite);
    expect(saved.status).toBe(201);
    const added = await post(app, `${podUrl}/players`, { name: "Dee", commanderCardId: null }, invite);
    expect(added.status).toBe(201);

    // ...but it may not change the pod, make a new invite link, or attach an owner.
    const renamed = await patch(app, podUrl, { tagline: "Changed" }, invite);
    expect(renamed.status).toBe(403);
    expect((await asJson<ApiError>(renamed)).code).toBe("not_owner");
    const newLink = await post(app, `${podUrl}/invite-link`, {}, invite);
    expect(newLink.status).toBe(403);
    expect((await asJson<ApiError>(newLink)).code).toBe("not_owner");
    const attached = await post(app, `${podUrl}/owner`, {}, { ...invite, ...asUser("alice") });
    expect(attached.status).toBe(403);
    expect((await asJson<ApiError>(attached)).code).toBe("not_owner");

    // Claiming a name with it still needs an account.
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");
    const claimUrl = `${podUrl}/players/${ben.id}/claim`;
    const anonymous = await post(app, claimUrl, {}, invite);
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("sign_in_required");

    const claimed = await post(app, claimUrl, {}, { ...invite, ...asUser("bob") });
    expect(claimed.status).toBe(200);
    expect((await asJson<PlayerResponse>(claimed)).player).toMatchObject({ id: ben.id, claimed: true, creator: false });
    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canClaim: true, canViewGames: true, role: "member", user: USERS.bob, playerId: ben.id }),
    );

    // The creator's own name is not for the people invited, even with an account.
    const ana = players.find((player) => player.name === "Ana");
    if (!ana) throw new Error("missing Ana");
    const creatorsName = `${podUrl}/players/${ana.id}/claim`;
    const refused = await post(app, creatorsName, {}, { ...invite, ...asUser("cara") });
    expect(refused.status).toBe(403);
    expect((await asJson<ApiError>(refused)).code).toBe("not_allowed");

    // The owner's key claims it, and the mark stays on the name.
    const byOwner = await post(app, creatorsName, {}, { ...owner(created.ownerToken), ...asUser("alice") });
    expect(byOwner.status).toBe(200);
    expect((await asJson<PlayerResponse>(byOwner)).player).toMatchObject({ id: ana.id, claimed: true, creator: true });
  });

  it("makes a new invite link for the owner, which stops the old one at once", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podUrl = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const key = owner(created.ownerToken);
    const gamesUrl = `${podUrl}/games`;
    const players = (await roster(app, created.pod.name)).players;

    const missing = await post(app, `${podUrl}/invite-link`, {});
    expect(missing.status).toBe(401);
    expect((await asJson<ApiError>(missing)).code).toBe("owner_key_required");

    const stranger = await post(app, `${podUrl}/invite-link`, {}, asUser("alice"));
    expect(stranger.status).toBe(403);
    expect((await asJson<ApiError>(stranger)).code).toBe("not_allowed");

    const made = await post(app, `${podUrl}/invite-link`, {}, key);
    expect(made.status).toBe(201);
    // The answer carries the new key and never the owner's.
    const text = await made.text();
    expect(text).not.toContain(created.ownerToken);
    const { inviteToken } = JSON.parse(text) as InviteLinkResponse;
    expect(inviteToken).not.toBe(created.inviteToken);

    const oldLink = await post(app, gamesUrl, gameBody(players), owner(created.inviteToken));
    expect(oldLink.status).toBe(403);
    expect((await asJson<ApiError>(oldLink)).code).toBe("not_owner");

    const newLink = await post(app, gamesUrl, gameBody(players), owner(inviteToken));
    expect(newLink.status).toBe(201);
  });

  it("takes the creator's place in the roster, and refuses any other", async () => {
    const { app } = setup();
    for (const value of [-1, 3, 1.5, "0"]) {
      const response = await post(app, "/api/pods", {
        name: uniquePodName("Creator Pod"),
        tagline: null,
        isPrivate: false,
        players: [{ name: "Ana", commanderCardId: null }, { name: "Ben", commanderCardId: null }],
        claimedPlayerIndex: value,
      });
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty("claimedPlayerIndex");
    }

    const none = await createPod(app, { claimedPlayerIndex: null });
    expect((await roster(app, none.pod.name)).players.map((player) => player.creator)).toEqual([false, false, false]);
  });

  it("keeps a pod made before invite links open to its owner key alone", async () => {
    const { app, store } = setup();
    const created = await store.createPod({
      name: "Old_Pod#Pod",
      tagline: null,
      isPrivate: true,
      ownerKeyHash: hashOwnerKey("the-old-key"),
      players: [{ name: "Ana", commanderCardId: null }],
    });
    const accessUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/access`;

    expect(
      await asJson<AccessResponse>(await request(app, accessUrl, { headers: owner("the-old-key") })),
    ).toEqual(fullAccess({ isOwner: true, canRecord: true, canClaim: true, deletesAtOnce: true }));

    // No invite key exists for this pod, so no key but the owner's opens it.
    const stranger = await asJson<AccessResponse>(await request(app, accessUrl, { headers: owner("an-invite-key") }));
    expect(stranger.isOwner).toBe(false);
    expect(stranger.canRecord).toBe(false);
    expect(stranger.canClaim).toBe(false);
    expect(stranger.canViewGames).toBe(false);
  });
});

describe("linking a name by account ID", () => {
  it("claims the name for the account whose ID it is, and joins the pod", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    const cyd = players.find((player) => player.name === "Cyd");
    if (!ben || !cyd) throw new Error("missing the roster");
    const url = `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/link`;

    // Only the pod's owner may link a name this way.
    const anonymous = await post(app, url, { accountId: "Bob#goblin" });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("owner_key_required");

    const signedInStranger = await post(app, url, { accountId: "Bob#goblin" }, asUser("alice"));
    expect(signedInStranger.status).toBe(403);
    expect((await asJson<ApiError>(signedInStranger)).code).toBe("not_allowed");

    // An ID no account has is named plainly, beside the field.
    const unknown = await post(app, url, { accountId: "Nobody#here" }, key);
    expect(unknown.status).toBe(404);
    const unknownError = await asJson<ApiError>(unknown);
    expect(unknownError.fields).toHaveProperty("accountId");
    expect(unknownError.error).toMatch(/No account has that ID/);

    // An ID that breaks the shared rules is refused before any lookup.
    const malformed = await post(app, url, { accountId: "no spaces here" }, key);
    expect(malformed.status).toBe(400);
    expect((await asJson<ApiError>(malformed)).fields).toHaveProperty("accountId");

    // The lookup ignores case, and the answer carries the account's ID.
    const linked = await post(app, url, { accountId: "BOB#GOBLIN" }, key);
    expect(linked.status).toBe(200);
    const claimed = (await asJson<PlayerResponse>(linked)).player;
    expect(claimed).toMatchObject({ id: ben.id, name: "Ben", claimed: true });
    expect(claimed.progress?.accountId).toBe("Bob#goblin");

    // The account joins the pod as a member, exactly as a personal link would make it.
    expect(await accessAs(app, podName, "bob")).toEqual(
      fullAccess({ canClaim: true, role: "member", user: USERS.bob, playerId: ben.id }),
    );

    // Asking again changes nothing.
    const again = await post(app, url, { accountId: "Bob#goblin" }, key);
    expect(again.status).toBe(200);
    expect((await asJson<PlayerResponse>(again)).player.claimed).toBe(true);

    // A name that is already claimed stays with its account.
    const taken = await post(app, url, { accountId: "Alice#the_Archivist" }, key);
    expect(taken.status).toBe(409);
    expect((await asJson<ApiError>(taken)).error).toMatch(/already been claimed/);

    // And one account holds one name in a pod.
    const secondName = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${cyd.id}/link`, { accountId: "Bob#goblin" }, key);
    expect(secondName.status).toBe(409);
    expect((await asJson<ApiError>(secondName)).error).toMatch(/another name/);

    // The roster now says the name is claimed.
    const rosterNow = await roster(app, podName);
    expect(rosterNow.players.find((player) => player.id === ben.id)?.claimed).toBe(true);
  });
});

describe("an account's display name and hashtag name", () => {
  it("changes both names together, and the new ID links a name", async () => {
    const { app } = setup();
    const before = await asJson<MeResponse>(
      await request(app, "/api/me", { headers: asUser("alice") }),
    );
    expect(before.identity?.accountId).toBe("Alice#the_Archivist");

    const response = await patch(
      app,
      "/api/me/identity",
      { displayName: "Alice the Bold", hashtag: "Archivist_2" },
      asUser("alice"),
    );
    expect(response.status).toBe(200);
    const body = await asJson<UpdateIdentityResponse>(response);
    expect(body.identity).toEqual({
      displayName: "Alice the Bold",
      hashtag: "Archivist_2",
      accountId: "Alice the Bold#Archivist_2",
    });
    expect(body.user.name).toBe("Alice the Bold");

    // The profile and the session read the new name at once.
    const after = await asJson<MeResponse>(
      await request(app, "/api/me", { headers: asUser("alice") }),
    );
    expect(after.identity).toEqual(body.identity);
    expect(after.user.name).toBe("Alice the Bold");

    // The new ID, typed in any case, links a roster name to the account.
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing the roster");
    const linked = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}/link`,
      { accountId: "alice the bold#archivist_2" },
      owner(created.ownerToken),
    );
    expect(linked.status).toBe(200);
    expect((await asJson<PlayerResponse>(linked)).player.progress?.accountId).toBe(
      "Alice the Bold#Archivist_2",
    );
  });

  it("refuses an ID another account holds, even when only the case differs, and changes nothing", async () => {
    const { app } = setup();

    const anonymous = await request(app, "/api/me/identity", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Alice", hashtag: "the_Archivist" }),
    });
    expect(anonymous.status).toBe(401);

    for (const hashtag of ["the_Archivist", "THE_ARCHIVIST"]) {
      const refused = await patch(
        app,
        "/api/me/identity",
        { displayName: hashtag === "the_Archivist" ? "Alice" : "ALICE", hashtag },
        asUser("bob"),
      );
      expect(refused.status, hashtag).toBe(409);
      const error = await asJson<ApiError>(refused);
      expect(error.code).toBe("conflict");
      expect(error.fields).toHaveProperty("hashtag");
      expect(error.error).toMatch(/account ID is taken/);
    }

    // Both names are still the ones the account had.
    const bob = await asJson<MeResponse>(
      await request(app, "/api/me", { headers: asUser("bob") }),
    );
    expect(bob.identity?.accountId).toBe("Bob#goblin");

    // A hashtag that breaks the rules is refused before any lookup.
    const invalid = await patch(
      app,
      "/api/me/identity",
      { displayName: "Bob", hashtag: "no spaces" },
      asUser("bob"),
    );
    expect(invalid.status).toBe(400);
    expect((await asJson<ApiError>(invalid)).fields).toHaveProperty("hashtag");
  });

  it("answers whether an ID is free as the sign-up form types it", async () => {
    const { app } = setup();

    const taken = await asJson<AccountIdCheckResponse>(
      await request(app, "/api/account-id?displayName=Alice&hashtag=the_Archivist"),
    );
    expect(taken).toEqual({ accountId: "Alice#the_Archivist", available: false });

    const caseOnly = await asJson<AccountIdCheckResponse>(
      await request(app, "/api/account-id?displayName=alice&hashtag=THE_ARCHIVIST"),
    );
    expect(caseOnly.available).toBe(false);

    const free = await asJson<AccountIdCheckResponse>(
      await request(app, "/api/account-id?displayName=Alex&hashtag=goblin"),
    );
    expect(free).toEqual({ accountId: "Alex#goblin", available: true });
  });
});

describe("levels and experience", () => {
  it("carries a claimed name's level, title and experience from every pod it has a name in", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Second Pod") });

    // One game in each pod, won by Ana, so her name earns a player trophy there.
    for (const created of [first, second]) {
      const players = (await roster(app, created.pod.name)).players;
      const ana = players.find((player) => player.name === "Ana");
      await post(
        app,
        `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
        gameBody(players, { winnerId: ana?.id }),
        owner(created.ownerToken),
      );
    }

    // Alice claims Ana in both pods, by account ID in each.
    const anaOf = async (podName: string) =>
      (await roster(app, podName)).players.find((player) => player.name === "Ana");
    const firstAna = await anaOf(first.pod.name);
    const secondAna = await anaOf(second.pod.name);
    if (!firstAna || !secondAna) throw new Error("missing Ana");

    for (const [podName, player, token] of [
      [first.pod.name, firstAna, first.ownerToken],
      [second.pod.name, secondAna, second.ownerToken],
    ] as const) {
      const response = await post(
        app,
        `/api/pods/${encodeURIComponent(podName)}/players/${player.id}/link`,
        { accountId: "Alice#the_Archivist" },
        owner(token),
      );
      expect(response.status).toBe(200);
    }

    const pointsIn = async (podName: string, playerId: string) => {
      const body = await asJson<PodTrophiesResponse>(
        await request(app, `/api/pods/${encodeURIComponent(podName)}/trophies`),
      );
      return body.points.players[playerId] ?? 0;
    };
    const firstPoints = await pointsIn(first.pod.name, firstAna.id);
    const secondPoints = await pointsIn(second.pod.name, secondAna.id);
    expect(firstPoints).toBeGreaterThan(0);
    expect(secondPoints).toBeGreaterThan(0);
    const experience = firstPoints + secondPoints;

    // The standings carry the level beside the name, and an unclaimed name carries none.
    // The same facts fill the card: Ana's two games and two wins over both pods, and the four player trophies they earned.
    const account = {
      accountId: "Alice#the_Archivist",
      displayName: "Alice",
      games: 2,
      wins: 2,
      trophies: 4,
    };
    const stats = await asJson<StatsResponse>(
      await request(app, `/api/pods/${encodeURIComponent(first.pod.name)}/stats?season=all`),
    );
    const row = stats.standings.find((entry) => entry.player.id === firstAna.id);
    expect(row?.player.progress).toEqual(progressFor(experience, account));
    expect(row?.player.progress?.level).toBe(levelFor(experience));
    expect(row?.player.progress?.title).toBe(titleFor(levelFor(experience)));
    const unclaimed = stats.standings.find((entry) => entry.player.name === "Ben");
    expect(unclaimed?.player.progress).toBeNull();

    // The player's page carries the same facts, with no extra request.
    const page = await asJson<PlayerStatsResponse>(
      await request(app, `/api/pods/${encodeURIComponent(first.pod.name)}/players/${firstAna.id}/stats`),
    );
    expect(page.stats.player.progress).toEqual(progressFor(experience, account));

    // The whole roster carries it too, and the profile's own figure is the same sum.
    const list = await roster(app, first.pod.name);
    expect(list.players.find((player) => player.id === firstAna.id)?.progress?.points).toBe(experience);
    const me = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }));
    expect(me.identity?.accountId).toBe("Alice#the_Archivist");
    expect(me.experience).toBe(experience);
  });

  it("keeps a name's level after its account is unlinked, and gives it back on a new claim", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ana = players.find((player) => player.name === "Ana");
    if (!ana) throw new Error("missing Ana");
    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { winnerId: ana.id }),
      owner(created.ownerToken),
    );

    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ana.id}/link`,
      { accountId: "Alice#the_Archivist" },
      owner(created.ownerToken),
    );
    const claimed = await roster(app, created.pod.name);
    expect(claimed.players.find((player) => player.id === ana.id)?.progress).not.toBeNull();

    // Unlinking takes the level away from the name, without touching its points.
    await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ana.id}/claim-link`, {
      method: "DELETE",
      headers: owner(created.ownerToken),
    });
    const unlinked = await roster(app, created.pod.name);
    expect(unlinked.players.find((player) => player.id === ana.id)?.progress).toBeNull();
  });
});

describe("members", () => {
  it("lists members newest first, fills their account details, and guards roles", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const podName = created.pod.name;
    const key = owner(created.ownerToken);
    const membersUrl = `/api/pods/${encodeURIComponent(podName)}/members`;
    const players = (await roster(app, podName)).players;
    const ben = players.find((player) => player.name === "Ben");
    if (!ben) throw new Error("missing Ben");

    // Alice and Cara are owners; Bob joins by claiming Ben.
    await post(app, `/api/pods/${encodeURIComponent(podName)}/owner`, {}, { ...key, ...asUser("alice") });
    await post(app, `/api/pods/${encodeURIComponent(podName)}/owner`, {}, { ...key, ...asUser("cara") });
    const token = await makeClaimLink(app, podName, ben.id, key);
    await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`, {}, {
      ...asUser("bob"),
      ...claimHeader(token),
    });

    const anonymous = await request(app, membersUrl);
    expect(anonymous.status).toBe(401);

    const asMember = await request(app, membersUrl, { headers: asUser("bob") });
    expect(asMember.status).toBe(403);
    expect((await asJson<ApiError>(asMember)).code).toBe("not_allowed");

    const list = await request(app, membersUrl, { headers: asUser("alice") });
    expect(list.status).toBe(200);
    const body = await asJson<MemberListResponse>(list);
    expect(body.members.map((member) => member.userId)).toEqual([
      USERS.bob.id,
      USERS.cara.id,
      USERS.alice.id,
    ]);
    expect(body.members[0]).toMatchObject({
      userId: USERS.bob.id,
      email: USERS.bob.email,
      name: USERS.bob.name,
      role: "member",
      player: { id: ben.id, name: "Ben", claimed: true },
    });

    // An owner changes another member's role.
    const promoted = await put(app, `${membersUrl}/${USERS.bob.id}`, { role: "recorder" }, asUser("alice"));
    expect(promoted.status).toBe(200);
    expect((await asJson<{ member: { role: string } }>(promoted)).member.role).toBe("recorder");

    const invalidRole = await put(app, `${membersUrl}/${USERS.bob.id}`, { role: "king" }, asUser("alice"));
    expect(invalidRole.status).toBe(400);
    expect((await asJson<ApiError>(invalidRole)).fields).toHaveProperty("role");

    const unknownMember = await put(app, `${membersUrl}/user-nobody`, { role: "member" }, asUser("alice"));
    expect(unknownMember.status).toBe(404);

    const selfRole = await put(app, `${membersUrl}/${USERS.alice.id}`, { role: "member" }, asUser("alice"));
    expect(selfRole.status).toBe(403);
    expect((await asJson<ApiError>(selfRole)).code).toBe("not_allowed");

    const selfRemove = await request(app, `${membersUrl}/${USERS.alice.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(selfRemove.status).toBe(403);

    // Removing another owner needs demoting first.
    const removeOwner = await request(app, `${membersUrl}/${USERS.cara.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(removeOwner.status).toBe(409);
    expect((await asJson<ApiError>(removeOwner)).code).toBe("conflict");

    const demoted = await put(app, `${membersUrl}/${USERS.cara.id}`, { role: "member" }, asUser("alice"));
    expect(demoted.status).toBe(200);
    const removeDemoted = await request(app, `${membersUrl}/${USERS.cara.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(removeDemoted.status).toBe(204);

    // Removing Bob clears his membership but keeps the name he claimed.
    const removeBob = await request(app, `${membersUrl}/${USERS.bob.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(removeBob.status).toBe(204);
    expect((await roster(app, podName)).players.find((player) => player.id === ben.id)?.claimed).toBe(true);
    const removedAgain = await request(app, `${membersUrl}/${USERS.bob.id}`, {
      method: "DELETE",
      headers: asUser("alice"),
    });
    expect(removedAgain.status).toBe(404);
  });
});

describe("my profile", () => {
  it("lists membership and claimed pods, newest first, with each roster", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Second Pod") });

    // Alice owns the first pod.
    await post(app, `/api/pods/${encodeURIComponent(first.pod.name)}/owner`, {}, {
      ...owner(first.ownerToken),
      ...asUser("alice"),
    });

    // Alice claims a name in the second, then loses her membership there.
    const secondPlayers = (await roster(app, second.pod.name)).players;
    const claimedPlayer = secondPlayers[0];
    if (!claimedPlayer) throw new Error("missing player");
    const token = await makeClaimLink(app, second.pod.name, claimedPlayer.id, owner(second.ownerToken));
    await post(app, `/api/pods/${encodeURIComponent(second.pod.name)}/players/${claimedPlayer.id}/claim`, {}, {
      ...asUser("alice"),
      ...claimHeader(token),
    });
    const removed = await request(app, `/api/pods/${encodeURIComponent(second.pod.name)}/members/${USERS.alice.id}`, {
      method: "DELETE",
      headers: owner(second.ownerToken),
    });
    expect(removed.status).toBe(204);

    const anonymous = await request(app, "/api/me");
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("sign_in_required");

    const response = await request(app, "/api/me", { headers: asUser("alice") });
    expect(response.status).toBe(200);
    const body = await asJson<MeResponse>(response);
    expect(body.user).toEqual(USERS.alice);
    // Until the account saves a card, it carries the default one.
    expect(body.card).toEqual(DEFAULT_PLAYER_CARD);
    expect(body.pods.map((entry) => entry.pod.name)).toEqual([second.pod.name, first.pod.name]);
    expect(body.pods[0]?.role).toBeNull();
    expect(body.pods[0]?.player).toMatchObject({ id: claimedPlayer.id, claimed: true, card: DEFAULT_PLAYER_CARD });
    // Each pod comes with its roster and its banner, so the profile can draw the banner.
    expect(body.pods[0]?.players.map((player) => player.name)).toEqual(["Ana", "Ben", "Cyd"]);
    expect(body.pods[0]?.pod.banner).toEqual({ scene: "void" });
    // A claimed name with no games yet has an empty record; a pod with no name has none.
    expect(body.pods[0]?.record).toEqual({ games: 0, wins: 0, rate: 0 });
    expect(body.pods[1]).toMatchObject({ role: "owner", player: null, record: null });
    expect(body.totals).toEqual({ games: 0, wins: 0, rate: 0 });

    const empty = await request(app, "/api/me", { headers: asUser("cara") });
    expect(await asJson<MeResponse>(empty)).toEqual({
      user: USERS.cara,
      identity: { displayName: "Cara", hashtag: "99", accountId: "Cara#99" },
      experience: 0,
      card: DEFAULT_PLAYER_CARD,
      trophies: 0,
      totals: { games: 0, wins: 0, rate: 0 },
      performance: {
        seasons: [],
        commanders: [],
        solRings: 0,
        longestWinRun: 0,
        winTurn: null,
        winOneSidedness: null,
      },
      decks: [],
      pods: [],
      siteAdmin: false,
    });
  });

  it("counts the claimed name's record in each pod, and over every pod together", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: uniquePodName("Second Pod") });

    // Alice claims Ana in both pods.
    for (const created of [first, second]) {
      const ana = (await roster(app, created.pod.name)).players[0];
      if (!ana) throw new Error("missing Ana");
      const token = await makeClaimLink(app, created.pod.name, ana.id, owner(created.ownerToken));
      const claimed = await post(app, `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ana.id}/claim`, {}, {
        ...asUser("alice"),
        ...claimHeader(token),
      });
      expect(claimed.status).toBe(200);
    }

    // Two games in the first pod, one of them won by Ana; one game, won, in the second.
    const firstPlayers = (await roster(app, first.pod.name)).players;
    await post(app, `/api/pods/${encodeURIComponent(first.pod.name)}/games`, gameBody(firstPlayers), owner(first.ownerToken));
    await post(
      app,
      `/api/pods/${encodeURIComponent(first.pod.name)}/games`,
      gameBody(firstPlayers, { playedOn: "2027-11-09", winnerId: firstPlayers[1]?.id }),
      owner(first.ownerToken),
    );
    const secondPlayers = (await roster(app, second.pod.name)).players;
    await post(app, `/api/pods/${encodeURIComponent(second.pod.name)}/games`, gameBody(secondPlayers), owner(second.ownerToken));

    const body = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }));
    const recordIn = Object.fromEntries(body.pods.map((entry) => [entry.pod.name, entry.record]));
    expect(recordIn[first.pod.name]).toEqual({ games: 2, wins: 1, rate: 0.5 });
    expect(recordIn[second.pod.name]).toEqual({ games: 1, wins: 1, rate: 1 });
    expect(body.totals).toEqual({ games: 3, wins: 2, rate: 2 / 3 });

    // The profile counts every trophy the account's names earned, in both pods, and nobody else's.
    let earned = 0;
    for (const [created, players] of [
      [first, firstPlayers],
      [second, secondPlayers],
    ] as const) {
      const trophies = await asJson<PodTrophiesResponse>(
        await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/trophies`),
      );
      // Ana, the first name on each roster, is the one Alice claimed there.
      earned += trophies.awards.filter((award) => award.owner === "player" && award.playerId === players[0]?.id).length;
    }
    expect(earned).toBeGreaterThan(0);
    expect(body.trophies).toBe(earned);
  });

  it("lets only the signed-in account save its own player card, as a whole", async () => {
    const { app } = setup();
    const card: PlayerCard = {
      body: "slim",
      hair: "spiky",
      skin: "green",
      art: "mountain",
      colors: ["R", "G"],
      flavor: "Krenko was merely a warm-up.",
    };

    const anonymous = await patch(app, "/api/me", { card });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("sign_in_required");

    const saved = await patch(app, "/api/me", { card }, asUser("alice"));
    expect(saved.status).toBe(200);
    expect(await asJson<MeCardResponse>(saved)).toEqual({ card });
    expect((await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }))).card).toEqual(
      card,
    );

    // Another account's card stays the default until it saves its own.
    expect((await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("bob") }))).card).toEqual(
      DEFAULT_PLAYER_CARD,
    );

    // A new card replaces the old one, every part of it.
    const again = await patch(app, "/api/me", { card: { ...card, hair: "bald", flavor: null } }, asUser("alice"));
    expect(await asJson<MeCardResponse>(again)).toEqual({ card: { ...card, hair: "bald", flavor: null } });

    // The mana colors come back once each and in the order of a cost; an empty flavor text is kept as null.
    const ordered = await patch(
      app,
      "/api/me",
      { card: { ...card, colors: ["G", "R", "G"], flavor: "   " } },
      asUser("alice"),
    );
    expect(await asJson<MeCardResponse>(ordered)).toEqual({ card: { ...card, colors: ["R", "G"], flavor: null } });

    for (const [body, field] of [
      [{ card: { ...card, body: "giant" } }, "card.body"],
      [{ card: { ...card, hair: 7 } }, "card.hair"],
      [{ card: { ...card, skin: "gold" } }, "card.skin"],
      [{ card: { ...card, art: "moon" } }, "card.art"],
      [{ card: { ...card, colors: "R" } }, "card.colors"],
      [{ card: { ...card, colors: ["R", "X"] } }, "card.colors"],
      [{ card: { ...card, flavor: "x".repeat(LIMITS.cardFlavor + 1) } }, "card.flavor"],
      [{ card: { ...card, flavor: 7 } }, "card.flavor"],
      [{ character: "goblin" }, "card"],
      [{ card: "goblin" }, "card"],
    ] as const) {
      const response = await patch(app, "/api/me", body, asUser("alice"));
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty(field);
    }
    const notAnObject = await patch(app, "/api/me", "goblin", asUser("alice"));
    expect(notAnObject.status).toBe(400);
    expect((await asJson<ApiError>(notAnObject)).fields).toHaveProperty("body");

    // A refused request left the card as it was.
    expect((await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("alice") }))).card).toEqual({
      ...card,
      flavor: null,
    });
  });

  it("carries a claimed name's card into its pod, and leaves an unclaimed name without one", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const players = (await roster(app, podName)).players;
    const ben = players[1];
    if (!ben) throw new Error("missing Ben");
    const card: PlayerCard = { ...DEFAULT_PLAYER_CARD, skin: "violet", colors: ["U", "B"] };

    // Nobody has claimed a name, so no name carries a card.
    expect(players.map((player) => player.card)).toEqual([null, null, null]);

    const token = await makeClaimLink(app, podName, ben.id, owner(created.ownerToken));
    await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/claim`, {}, {
      ...asUser("bob"),
      ...claimHeader(token),
    });
    // A claimed name carries the default card until its account saves one.
    expect((await roster(app, podName)).players.map((player) => player.card)).toEqual([
      null,
      DEFAULT_PLAYER_CARD,
      null,
    ]);

    await patch(app, "/api/me", { card }, asUser("bob"));

    // The roster, the player's page and the profile all show Ben with Bob's card.
    expect((await roster(app, podName)).players.map((player) => player.card)).toEqual([null, card, null]);
    const stats = await asJson<PlayerStatsResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}/stats`));
    expect(stats.stats.player).toMatchObject({ name: "Ben", claimed: true, card });
    const profile = await asJson<MeResponse>(await request(app, "/api/me", { headers: asUser("bob") }));
    expect(profile.pods[0]?.player).toMatchObject({ id: ben.id, card });
    expect(profile.pods[0]?.players.map((player) => player.card)).toEqual([null, card, null]);

    // Another account's card never reaches Ben.
    await patch(app, "/api/me", { card: { ...card, skin: "sage" } }, asUser("alice"));
    expect((await roster(app, podName)).players.map((player) => player.card)).toEqual([null, card, null]);

    // Nobody may set a roster name's card in the pod: it belongs to the account.
    const refused = await patch(app, `/api/pods/${encodeURIComponent(podName)}/players/${ben.id}`, { card }, owner(created.ownerToken));
    expect(refused.status).toBe(400);
  });
});

describe("the pod's banner", () => {
  it("starts in Blind Eternities, and lets a member or the owner key set its scene", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const podName = created.pod.name;
    const url = `/api/pods/${encodeURIComponent(podName)}/banner`;
    expect(created.pod.banner).toEqual({ scene: "void" });

    const anonymous = await patch(app, url, { scene: "city" });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("sign_in_required");

    // A signed-in visitor who is not in the pod may not.
    const stranger = await patch(app, url, { scene: "city" }, asUser("bob"));
    expect(stranger.status).toBe(403);
    expect((await asJson<ApiError>(stranger)).code).toBe("not_allowed");

    // The owner key may.
    const byKey = await patch(app, url, { scene: "city" }, owner(created.ownerToken));
    expect(byKey.status).toBe(200);
    expect((await asJson<PodResponse>(byKey)).pod.banner).toEqual({ scene: "city" });
    expect((await asJson<PodResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}`))).pod.banner).toEqual({
      scene: "city",
    });

    // A member may, with no role that lets them record, and may still not change the pod's details.
    const cyd = (await roster(app, podName)).players[2];
    if (!cyd) throw new Error("missing Cyd");
    const token = await makeClaimLink(app, podName, cyd.id, owner(created.ownerToken));
    const claimed = await post(app, `/api/pods/${encodeURIComponent(podName)}/players/${cyd.id}/claim`, {}, {
      ...asUser("cara"),
      ...claimHeader(token),
    });
    expect(claimed.status).toBe(200);
    const byMember = await patch(app, url, { scene: "forest" }, asUser("cara"));
    expect(byMember.status).toBe(200);
    expect((await asJson<PodResponse>(byMember)).pod.banner).toEqual({ scene: "forest" });
    const details = await patch(app, `/api/pods/${encodeURIComponent(podName)}`, { name: "Not theirs to change" }, asUser("cara"));
    expect(details.status).toBe(403);

    // The scene must be one of the drawn places.
    for (const [body, field] of [
      [{ scene: "desert" }, "scene"],
      [{ scene: 7 }, "scene"],
      [{ scene: null }, "scene"],
      [{}, "scene"],
    ] as const) {
      const response = await patch(app, url, body, owner(created.ownerToken));
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty(field);
    }
    const notAnObject = await patch(app, url, "city", owner(created.ownerToken));
    expect(notAnObject.status).toBe(400);
    expect((await asJson<ApiError>(notAnObject)).fields).toHaveProperty("body");

    // A refused request left the scene as it was.
    expect((await asJson<PodResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}`))).pod.banner).toEqual({
      scene: "forest",
    });
  });
});

describe("a player's page", () => {
  it("computes a player's record over every season and stays public", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const key = owner(created.ownerToken);
    const gamesUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const ana = players.find((player) => player.name === "Ana");
    const ben = players.find((player) => player.name === "Ben");
    if (!ana || !ben) throw new Error("missing players");

    await post(app, gamesUrl, gameBody(players, { playedOn: "2027-11-02" }), key);
    await post(
      app,
      gamesUrl,
      gameBody(players, { playedOn: "2027-05-10", winnerId: ben.id }),
      key,
    );

    const response = await request(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ana.id}/stats`,
    );
    expect(response.status).toBe(200);
    const { stats } = await asJson<{ stats: import("../shared/stats").PlayerOverview }>(response);

    expect(stats.player).toMatchObject({ id: ana.id, name: "Ana" });
    expect(stats.games).toBe(2);
    expect(stats.wins).toBe(1);
    expect(stats.rate).toBe(0.5);
    expect(stats.seasons).toEqual([
      { seasonId: "2027-09", games: 1, wins: 1 },
      { seasonId: "2027-05", games: 1, wins: 0 },
    ]);
    expect(stats.commanders[0]).toMatchObject({
      commander: { id: atraxa.id },
      games: 2,
      wins: 1,
    });
    expect(stats.partners.map((entry) => entry.partner.name)).toEqual(["Ben", "Cyd"]);
    expect(stats.partners.every((entry) => entry.games === 2)).toBe(true);

    const unknown = await request(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/00000000-0000-4000-8000-000000000000/stats`,
    );
    expect(unknown.status).toBe(404);

    const malformed = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/players/nope/stats`);
    expect(malformed.status).toBe(404);
  });
});

describe("commander sets and pages", () => {
  it("fills a fetched card's set and page and catches up a cache row from before them", async () => {
    const { app, store, scryfall } = setup();
    const fake = scryfall as FakeScryfall;
    const created = await createPod(app);

    const before = await roster(app, created.pod.name);
    expect(before.players[0]?.commander).toMatchObject({
      setCode: "2x2",
      setName: "Double Masters 2022",
      scryfallUri: atraxa.scryfallUri,
    });

    // Simulate a row cached before the set columns and the page column existed.
    await store.saveCommander({ ...atraxa, setCode: null, setName: null, scryfallUri: null });
    const lookupsBefore = fake.lookups.length;

    const after = await roster(app, created.pod.name);
    expect(after.players[0]?.commander).toMatchObject({
      setCode: "2x2",
      setName: "Double Masters 2022",
      scryfallUri: atraxa.scryfallUri,
    });
    expect(fake.lookups.length).toBe(lookupsBefore + 1);

    const cached = await store.commandersByIds([atraxa.id]);
    expect(cached[0]).toMatchObject({
      setCode: "2x2",
      setName: "Double Masters 2022",
      scryfallUri: atraxa.scryfallUri,
    });
  });

  it("catches up a cache row that has a set but no page", async () => {
    const { app, store, scryfall } = setup();
    const fake = scryfall as FakeScryfall;
    const created = await createPod(app);

    // A row cached after sets were kept, but before the card's page was.
    await store.saveCommander({ ...atraxa, scryfallUri: null });
    const lookupsBefore = fake.lookups.length;

    const after = await roster(app, created.pod.name);
    expect(after.players[0]?.commander?.scryfallUri).toBe(atraxa.scryfallUri);
    expect(fake.lookups.length).toBe(lookupsBefore + 1);

    const cached = await store.commandersByIds([atraxa.id]);
    expect(cached[0]?.scryfallUri).toBe(atraxa.scryfallUri);
  });

  it("keeps the page address apart from the picture's address", async () => {
    const { app } = setup();
    const created = await createPod(app);

    const players = await roster(app, created.pod.name);
    expect(players.players[0]?.commander?.imageUrl).toBe(atraxa.imageUrl);
    expect(players.players[0]?.commander?.scryfallUri).toBe(atraxa.scryfallUri);
    expect(players.players[0]?.commander?.artUrl).toBe(atraxa.artUrl);
  });

  it("catches up a cache row that has a picture but no art, and leaves a card without pictures alone", async () => {
    const { app, store, scryfall } = setup();
    const fake = scryfall as FakeScryfall;
    const created = await createPod(app);

    // A row cached before the art was kept: it has the whole card's picture.
    await store.saveCommander({ ...atraxa, artUrl: null });
    const lookupsBefore = fake.lookups.length;

    const after = await roster(app, created.pod.name);
    expect(after.players[0]?.commander?.artUrl).toBe(atraxa.artUrl);
    expect(fake.lookups.length).toBe(lookupsBefore + 1);

    // The row is up to date now, so it is not fetched again.
    await roster(app, created.pod.name);
    expect(fake.lookups.length).toBe(lookupsBefore + 1);

    // A card Scryfall has no picture of is complete as it is.
    await store.saveCommander({ ...krenko, imageUrl: null, artUrl: null });
    const secondLookups = fake.lookups.length;
    const rosterAgain = await roster(app, created.pod.name);
    expect(rosterAgain.players[1]?.commander?.artUrl).toBeNull();
    expect(fake.lookups.length).toBe(secondLookups);
  });
});

describe("the look of a pod", () => {
  it("starts with the default skin and lets the owner choose another", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}`;

    expect(created.pod.skin).toEqual({ accent: "gold", pattern: "grid" });

    const changed = await patch(
      app,
      url,
      { accent: "red", pattern: "stars" },
      owner(created.ownerToken),
    );
    expect(changed.status).toBe(200);
    expect((await asJson<PodResponse>(changed)).pod.skin).toEqual({
      accent: "red",
      pattern: "stars",
    });

    const fetched = await asJson<PodResponse>(await request(app, url));
    expect(fetched.pod.skin).toEqual({ accent: "red", pattern: "stars" });
  });

  it("rejects an accent or pattern that is not allowed", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const key = owner(created.ownerToken);

    const badAccent = await patch(app, url, { accent: "purple" }, key);
    expect(badAccent.status).toBe(400);
    const accentError = await asJson<ApiError>(badAccent);
    expect(accentError.code).toBe("invalid");
    expect(accentError.fields).toHaveProperty("accent");

    const badPattern = await patch(app, url, { pattern: "dots" }, key);
    expect(badPattern.status).toBe(400);
    expect((await asJson<ApiError>(badPattern)).fields).toHaveProperty("pattern");
  });
});

describe("the player's page details", () => {
  it("sets and clears the line and accent", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ben = players[1];
    if (!ben) throw new Error("missing Ben");
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}`;
    const key = owner(created.ownerToken);

    const set = await patch(app, url, { tagline: "  The goblin king  ", accent: "blue" }, key);
    expect(set.status).toBe(200);
    expect((await asJson<PlayerResponse>(set)).player).toMatchObject({
      tagline: "The goblin king",
      accent: "blue",
    });

    // The player's page carries them.
    const stats = await asJson<PlayerStatsResponse>(await request(app, `${url}/stats`));
    expect(stats.stats.player).toMatchObject({ tagline: "The goblin king", accent: "blue" });

    // So does the pod's players list.
    const listed = (await roster(app, created.pod.name)).players.find(
      (entry) => entry.id === ben.id,
    );
    expect(listed).toMatchObject({ tagline: "The goblin king", accent: "blue" });

    const cleared = await patch(app, url, { tagline: "", accent: null }, key);
    expect(cleared.status).toBe(200);
    expect((await asJson<PlayerResponse>(cleared)).player).toEqual({
      ...ben,
      tagline: null,
      accent: null,
    });

    const nulled = await patch(app, url, { tagline: null }, key);
    expect(nulled.status).toBe(200);
    expect((await asJson<PlayerResponse>(nulled)).player.tagline).toBeNull();
  });

  it("refuses a field that is not allowed, and the banner fields a roster name no longer has", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ben = players[1];
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben?.id ?? ""}`;
    const key = owner(created.ownerToken);

    for (const [body, field] of [
      [{ tagline: "x".repeat(121) }, "tagline"],
      [{ accent: "purple" }, "accent"],
      [{ commanderCardId: "not-a-card" }, "commanderCardId"],
    ] as const) {
      const response = await patch(app, url, body, key);
      expect(response.status).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("invalid");
      expect(error.fields).toHaveProperty(field);
    }

    // The banner's scene belongs to the pod and the player card to the account,
    // so neither can be set on a roster name, not even by the owner.
    for (const body of [
      { bannerScene: "city" },
      { card: DEFAULT_PLAYER_CARD },
      { showcaseCommanderCardIds: [krenko.id] },
    ]) {
      const response = await patch(app, url, body, key);
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toHaveProperty("body");
    }

    // A body with no known field names the things it could change.
    const empty = await patch(app, url, {}, key);
    expect(empty.status).toBe(400);
    const emptyError = await asJson<ApiError>(empty);
    expect(emptyError.fields).toHaveProperty("body");
    expect(emptyError.fields?.body).toContain("tagline");
    expect(emptyError.fields?.body).toContain("accent");

    // A refused request changed nothing.
    const after = (await roster(app, created.pod.name)).players.find(
      (entry) => entry.id === ben?.id,
    );
    expect(after).toMatchObject({ tagline: null, accent: null, card: null });
  });

  it("lets the claimed account dress its name but not rename it without a role", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const ben = players[1];
    if (!ben) throw new Error("missing Ben");
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}`;
    const key = owner(created.ownerToken);
    const membersUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/members`;

    const token = await makeClaimLink(app, created.pod.name, ben.id, key);
    const claim = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}/claim`,
      {},
      { ...asUser("bob"), ...claimHeader(token) },
    );
    expect(claim.status).toBe(200);

    // Style only, without a recording role.
    const styled = await patch(
      app,
      url,
      { tagline: "Bob's line", accent: "green" },
      asUser("bob"),
    );
    expect(styled.status).toBe(200);
    expect((await asJson<PlayerResponse>(styled)).player).toMatchObject({
      tagline: "Bob's line",
      accent: "green",
    });

    const rename = await patch(app, url, { name: "Bobby" }, asUser("bob"));
    expect(rename.status).toBe(403);
    expect((await asJson<ApiError>(rename)).code).toBe("not_allowed");

    const commander = await patch(app, url, { commanderCardId: null }, asUser("bob"));
    expect(commander.status).toBe(403);

    const mixed = await patch(app, url, { tagline: "x", name: "Bobby" }, asUser("bob"));
    expect(mixed.status).toBe(403);

    const stranger = await patch(app, url, { tagline: "x" }, asUser("cara"));
    expect(stranger.status).toBe(403);
    expect((await asJson<ApiError>(stranger)).code).toBe("not_allowed");

    const anonymous = await patch(app, url, { tagline: "x" });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("owner_key_required");

    const ownerRename = await patch(
      app,
      url,
      { name: "Bobby", tagline: "Renamed by the owner" },
      key,
    );
    expect(ownerRename.status).toBe(200);

    // Making Bob a recorder gives him the name and commander too.
    const promoted = await put(app, `${membersUrl}/${USERS.bob.id}`, { role: "recorder" }, key);
    expect(promoted.status).toBe(200);
    const renamed = await patch(app, url, { name: "Bob Two" }, asUser("bob"));
    expect(renamed.status).toBe(200);
    expect((await asJson<PlayerResponse>(renamed)).player.name).toBe("Bob Two");
  });
});

describe("the last bracket", () => {
  const lastBracketOf = async (
    app: ReturnType<typeof createApp>,
    podName: string,
    headers: Record<string, string> = {},
  ): Promise<number | null> => {
    const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/stats`, { headers });
    expect(response.status).toBe(200);
    return (await asJson<StatsResponse>(response)).lastBracket;
  };

  it("is the bracket of the newest game that has one, over every season", async () => {
    const { app, store } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    expect(await lastBracketOf(app, created.pod.name)).toBeNull();

    const oldest = await post(app, url, gameBody(players, { playedOn: "2027-05-07", bracket: 2.4 }), key);
    const newest = await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 3.6 }), key);
    // The newest game of all was recorded before brackets were kept, so it is passed over.
    const pod = await store.findPodByName(created.pod.name);
    expect(pod).not.toBeNull();
    await store.createGame(
      pod!.id,
      {
        playedOn: "2027-12-10",
        winnerId: players[0]!.id,
        howWon: null,
        notes: null,
        oneSidedness: 3,
        turnCount: 8,
        bracket: null,
        table: players.slice(0, 2).map((player, position) => ({
          playerId: player.id,
          commanderCardId: null,
          turnOneSolRing: false,
          position,
        })),
      },
      null,
    );

    expect(await lastBracketOf(app, created.pod.name)).toBe(3.6);
    // Asking for another season changes nothing: the figure is the pod's, not the season's.
    const otherSeason = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/stats?season=2027-05`);
    expect((await asJson<StatsResponse>(otherSeason)).lastBracket).toBe(3.6);

    const newestId = (await asJson<SaveGameResponse>(newest)).game.id;
    const changed = await patch(app, `${url}/${newestId}`, gameBody(players, { playedOn: "2027-11-02", bracket: 4.1 }), key);
    expect(changed.status).toBe(200);
    expect(await lastBracketOf(app, created.pod.name)).toBe(4.1);

    const removed = await request(app, `${url}/${newestId}`, { method: "DELETE", headers: key });
    expect(removed.status).toBe(204);
    expect(await lastBracketOf(app, created.pod.name)).toBe(2.4);

    const oldestId = (await asJson<SaveGameResponse>(oldest)).game.id;
    const removedOldest = await request(app, `${url}/${oldestId}`, { method: "DELETE", headers: key });
    expect(removedOldest.status).toBe(204);
    expect(await lastBracketOf(app, created.pod.name)).toBeNull();
  });

  it("cleans floating-point noise", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const saved = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { bracket: 0.1 + 0.2 + 3 }),
      owner(created.ownerToken),
    );
    expect(saved.status).toBe(201);
    expect(await lastBracketOf(app, created.pod.name)).toBe(3.3);
  });

  it("stays with whoever may see a private pod's games", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const players = (await roster(app, created.pod.name)).players;
    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { bracket: 3.6 }),
      owner(created.ownerToken),
    );

    expect(await lastBracketOf(app, created.pod.name)).toBeNull();
    expect(await lastBracketOf(app, created.pod.name, owner(created.ownerToken))).toBe(3.6);
  });
});

describe("statistics over every season", () => {
  it("add up every season when asked for all", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);
    const statsOf = async (query: string) => {
      const response = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/stats${query}`);
      expect(response.status).toBe(200);
      const body = await asJson<StatsResponse>(response);
      return body.standings.map((row) => [row.player.name, row.wins, row.games]);
    };

    // One game this season and two in May, with a different winner each time.
    await post(app, url, gameBody(players, { playedOn: "2027-11-02" }), key);
    await post(app, url, gameBody(players, { playedOn: "2027-05-07", winnerId: players[1]?.id }), key);
    await post(app, url, gameBody(players, { playedOn: "2027-05-14", winnerId: players[2]?.id }), key);

    expect(await statsOf("")).toEqual([
      ["Ana", 1, 1],
      ["Ben", 0, 1],
      ["Cyd", 0, 1],
    ]);
    expect(await statsOf("?season=2027-05")).toEqual([
      ["Ben", 1, 2],
      ["Cyd", 1, 2],
      ["Ana", 0, 2],
    ]);
    expect(await statsOf("?season=all")).toEqual([
      ["Ana", 1, 3],
      ["Ben", 1, 3],
      ["Cyd", 1, 3],
    ]);

    const all = await asJson<StatsResponse>(await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/stats?season=all`));
    expect(all.pairs.map((pair) => [pair.first.name, pair.second.name, pair.games])).toHaveLength(3);
    expect(all.pairs.every((pair) => pair.games === 3)).toBe(true);
  });

  it("names a season it does not know, and mentions all", async () => {
    const { app } = setup();
    const created = await createPod(app);

    const bad = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/stats?season=2027-13`);
    expect(bad.status).toBe(400);
    expect((await asJson<{ fields: { season: string } }>(bad)).fields.season).toBe('Use a season id such as 2027-01, or "all".');
  });
});

describe("the pod record", () => {
  const overviewOf = async (app: ReturnType<typeof createApp>, podName: string, season?: string) => {
    const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/overview${season ? `?season=${season}` : ""}`);
    expect(response.status).toBe(200);
    return (await asJson<PodOverviewResponse>(response)).overview;
  };

  it("gives zeros and nulls for a pod without games", async () => {
    const { app } = setup();
    const created = await createPod(app);

    expect(await overviewOf(app, created.pod.name)).toEqual({
      games: 0,
      gameNights: 0,
      trophies: 0,
      podPoints: 0,
      averageBracket: null,
      bracketGames: 0,
      seasons: 0,
      firstSeason: null,
      mostWins: null,
      topWinRate: null,
      longestRun: null,
      rarestTrophies: [],
    });
  });

  it("counts a few games, and keeps the figures that need more games empty", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 3 }), key);
    await post(app, url, gameBody(players, { playedOn: "2027-11-09", bracket: 4 }), key);

    const overview = await overviewOf(app, created.pod.name);
    expect(overview).toMatchObject({
      games: 2,
      gameNights: 2,
      seasons: 1,
      firstSeason: "2027-09",
      averageBracket: 3.5,
      bracketGames: 2,
      mostWins: { playerId: players[0]?.id, wins: 2, share: 1 },
    });
    expect(overview.topWinRate).toBeNull();
    // Two wins in a row is under the three a run needs.
    expect(overview.longestRun).toBeNull();
    expect(overview.trophies).toBeGreaterThan(0);
    expect(overview.podPoints).toBeGreaterThan(0);

    // Too few ranked pods: the rarest badges name the highest steps instead.
    expect(overview.rarestTrophies[0]?.podCount).toBeNull();
    expect(overview.rarestTrophies[0]?.trophyId).toBeTruthy();
    expect(overview.rarestTrophies.length).toBeLessThanOrEqual(3);
  });

  it("covers only the season it is asked for, counting the trophies first earned in it", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    for (const [playedOn, bracket] of [
      ["2027-11-02", 3],
      ["2027-11-09", 4],
      ["2027-05-14", 2],
    ] as const) {
      const saved = await post(app, url, gameBody(players, { playedOn, bracket }), key);
      expect(saved.status).toBe(201);
    }

    const season = await overviewOf(app, created.pod.name, "2027-05");
    expect(season).toMatchObject({
      games: 1,
      gameNights: 1,
      seasons: 1,
      firstSeason: "2027-05",
      averageBracket: 2,
      bracketGames: 1,
      mostWins: { playerId: players[0]?.id, wins: 1, share: 1 },
    });
    // Nothing was first earned in May–August 2027, when the trophies were awarded by the saves of this season.
    expect(season.trophies).toBe(0);
    expect(season.podPoints).toBe(0);

    // A season without a game answers too, with nothing in it.
    expect(await overviewOf(app, created.pod.name, "2027-01")).toMatchObject({
      games: 0,
      seasons: 0,
      firstSeason: null,
      mostWins: null,
      trophies: 0,
      podPoints: 0,
    });

    // All time, with or without the parameter, still covers every game.
    expect((await overviewOf(app, created.pod.name)).games).toBe(3);
    const every = await overviewOf(app, created.pod.name, "all");
    expect(every.games).toBe(3);
    expect(every.trophies).toBeGreaterThan(0);

    const bad = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/overview?season=2027-13`);
    expect(bad.status).toBe(400);
    expect((await asJson<{ fields: { season: string } }>(bad)).fields.season).toBe('Use a season id such as 2027-01, or "all".');
  });

  it("fills every figure once a pod has enough games", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    for (let index = 0; index < 10; index += 1) {
      await post(
        app,
        url,
        gameBody(players, {
          playedOn: `2027-11-${String(index + 1).padStart(2, "0")}`,
          // Half the games at 4, half at 3.
          bracket: index % 2 === 0 ? 4 : 3,
        }),
        key,
      );
    }

    const overview = await overviewOf(app, created.pod.name);
    expect(overview).toMatchObject({
      games: 10,
      gameNights: 10,
      seasons: 1,
      firstSeason: "2027-09",
      bracketGames: 10,
      averageBracket: 3.5,
      mostWins: { playerId: players[0]?.id, wins: 10, share: 1 },
      topWinRate: { playerId: players[0]?.id, games: 10, wins: 10, rate: 1 },
      longestRun: { playerId: players[0]?.id, wins: 10 },
    });
    expect(overview.rarestTrophies.length).toBeGreaterThan(0);
  });

  it("is public even for a private pod, and names no date of play", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const players = (await roster(app, created.pod.name)).players;

    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { playedOn: "2027-11-02", bracket: 3 }),
      owner(created.ownerToken),
    );

    const response = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/overview`);
    expect(response.status).toBe(200);
    const raw = await response.clone().text();
    const overview = (await asJson<PodOverviewResponse>(response)).overview;
    expect(overview).toMatchObject({ games: 1, gameNights: 1, averageBracket: 3 });

    expect(raw).not.toContain("2027-11-02");
  });
});

describe("trophy rarity", () => {
  async function podWithGames(
    app: ReturnType<typeof createApp>,
    games: number,
    label: string,
  ): Promise<CreatePodResponse> {
    const created = await createPod(app, { name: uniquePodName(label) });
    const players = (await roster(app, created.pod.name)).players;
    for (let index = 0; index < games; index += 1) {
      await post(
        app,
        `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
        gameBody(players, { playedOn: `2027-11-${String(index + 1).padStart(2, "0")}` }),
        owner(created.ownerToken),
      );
    }
    return created;
  }

  const trophiesOf = async (app: ReturnType<typeof createApp>, podName: string) =>
    asJson<PodTrophiesResponse>(await request(app, `/api/pods/${encodeURIComponent(podName)}/trophies`));

  it("counts the pods with five games and how many of them hold each trophy", async () => {
    const { app } = setup();
    const first = await podWithGames(app, 5, "Ranked One");
    await podWithGames(app, 5, "Ranked Two");
    await podWithGames(app, 4, "Too Few");

    const state = await trophiesOf(app, first.pod.name);
    expect(state.rarity.rankedPods).toBe(2);
    expect(state.rarity.podsByTrophy["rule-0"]).toBe(2);
    // Elder Dragon needs five seasons, so neither ranked pod holds it.
    expect(state.rarity.podsByTrophy["elder-dragon"]).toBe(0);
  });

  it("counts a trophy once for each ranked pod that holds it", async () => {
    const { app } = setup();
    const first = await podWithGames(app, 5, "Ranked One");
    await podWithGames(app, 5, "Ranked Two");

    const state = await trophiesOf(app, first.pod.name);
    expect(state.rarity.rankedPods).toBe(2);
    expect(state.rarity.podsByTrophy["rule-0"]).toBe(2);
    // Neither pod's own trophy answer carries switches or definitions.
    expect(state).not.toHaveProperty("disabled");
    expect(state).not.toHaveProperty("trophies");
  });
});

describe("the bracket", () => {
  it("saves a bracket, reads it back in the game list, and refuses a save without one", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    const saved = await post(app, url, gameBody(players, { bracket: 4 }), key);
    expect(saved.status).toBe(201);
    const game = (await asJson<SaveGameResponse>(saved)).game;
    expect(game.bracket).toBe(4);

    const listed = await asJson<GameListResponse>(await request(app, url));
    expect(listed.games[0]?.bracket).toBe(4);

    const changed = await patch(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games/${game.id}`,
      gameBody(players, { bracket: 2.7 }),
      key,
    );
    expect(changed.status).toBe(200);
    expect((await asJson<SaveGameResponse>(changed)).game.bracket).toBe(2.7);

    // Every game recorded now carries a bracket: a save without one names the field.
    const nulled = await post(app, url, gameBody(players, { bracket: null }), key);
    expect(nulled.status).toBe(400);
    expect((await asJson<ApiError>(nulled)).fields).toHaveProperty("bracket");
    const missing = await post(app, url, gameBody(players, { bracket: undefined }), key);
    expect(missing.status).toBe(400);
    expect((await asJson<ApiError>(missing)).fields).toHaveProperty("bracket");
  });

  it("refuses a bracket outside one to five, one in steps finer than a tenth, and anything that is not a number", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    for (const value of [0, 6, 5.1, 0.9, 3.55, "3", true]) {
      const response = await post(app, url, gameBody(players, { bracket: value }), key);
      expect(response.status, String(value)).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("invalid");
      expect(error.fields).toHaveProperty("bracket");
    }

    const listed = await asJson<GameListResponse>(await request(app, url));
    expect(listed.games).toHaveLength(0);
  });

  it("saves a bracket between two whole ones, and keeps it to one decimal", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    // Tenths add up with floating-point noise; the game keeps only the decimal.
    const saved = await post(app, url, gameBody(players, { bracket: 2.7000000000000003 }), key);
    expect(saved.status).toBe(201);
    expect((await asJson<SaveGameResponse>(saved)).game.bracket).toBe(2.7);

    const listed = await asJson<GameListResponse>(await request(app, url));
    expect(listed.games[0]?.bracket).toBe(2.7);
    expect(JSON.stringify(listed.games[0]?.bracket)).toBe("2.7");
  });

  it("puts the bracket in the CSV export", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;

    await post(app, url, gameBody(players, { bracket: 2 }), owner(created.ownerToken));
    await post(app, url, gameBody(players, { bracket: 5 }), owner(created.ownerToken));

    const csv = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/export.csv`, {
      headers: owner(created.ownerToken),
    });
    expect(csv.status).toBe(200);
    const rows = (await csv.text()).replace(/^\uFEFF/, "").trim().split("\r\n");
    expect(rows[0]).toContain("Bracket");
    const columns = rows[0]?.split(",") ?? [];
    const bracketColumn = columns.indexOf("Bracket");
    expect(bracketColumn).toBeGreaterThan(0);
    // The games of one day stand in the order they were recorded.
    expect(rows.slice(1).map((row) => row.split(",")[bracketColumn])).toEqual(["2", "5"]);
  });
});

describe("the statistics page", () => {
  const statisticsOf = async (
    app: ReturnType<typeof createApp>,
    podName: string,
    headers: Record<string, string> = {},
  ) => {
    const response = await request(app, `/api/pods/${encodeURIComponent(podName)}/statistics`, { headers });
    expect(response.status).toBe(200);
    return (await asJson<PodStatisticsResponse>(response)).statistics;
  };

  it("gives every table for a public pod, dates included", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 2 }), key);
    await post(
      app,
      url,
      gameBody(players, { playedOn: "2027-11-02", bracket: 4, winnerId: players[1]?.id }),
      key,
    );

    const stats = await statisticsOf(app, created.pod.name);
    expect(stats.seasons[0]).toMatchObject({
      seasonId: "2027-09",
      games: 2,
      gameNights: 1,
      winners: 2,
      averageBracket: 3,
    });
    expect(stats.brackets).toEqual([
      { bracket: 1, games: 0 },
      { bracket: 2, games: 1 },
      { bracket: 3, games: 0 },
      { bracket: 4, games: 1 },
      { bracket: 5, games: 0 },
    ]);
    expect(stats.commanders).toHaveLength(2);
    expect(stats.headToHead[0]).toMatchObject({ games: 2, firstWins: 1, secondWins: 1 });
    expect(stats.nights?.busiest).toEqual([{ playedOn: "2027-11-02", games: 2, turns: 48 }]);
    expect(stats.nights?.favoriteWeekday).toEqual({ weekday: 2, nights: 1 });
  });

  it("counts a game between two brackets toward the nearer one, and averages its tenths", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const url = `/api/pods/${encodeURIComponent(created.pod.name)}/games`;
    const key = owner(created.ownerToken);

    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 2.7 }), key);
    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 3.4 }), key);
    // A dead heat counts toward the stronger bracket.
    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 4.5 }), key);
    await post(app, url, gameBody(players, { playedOn: "2027-11-02", bracket: 1 }), key);

    const stats = await statisticsOf(app, created.pod.name);
    expect(stats.brackets).toEqual([
      { bracket: 1, games: 1 },
      { bracket: 2, games: 0 },
      { bracket: 3, games: 2 },
      { bracket: 4, games: 0 },
      { bracket: 5, games: 1 },
    ]);
    expect(stats.seasons[0]?.averageBracket).toBeCloseTo(2.9, 10);
  });

  it("keeps a private pod's days of play for its owner and members", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const players = (await roster(app, created.pod.name)).players;
    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/games`,
      gameBody(players, { playedOn: "2027-11-02" }),
      owner(created.ownerToken),
    );

    const stranger = await statisticsOf(app, created.pod.name);
    expect(stranger.seasons[0]).toMatchObject({ seasonId: "2027-09", games: 1, gameNights: null });
    expect(stranger.nights).toBeNull();
    // The public tables are still there.
    expect(stranger.commanders).toHaveLength(2);
    expect(stranger.turns).toEqual([{ turns: 8, games: 1 }]);

    const ownerView = await statisticsOf(app, created.pod.name, owner(created.ownerToken));
    expect(ownerView.seasons[0]).toMatchObject({ gameNights: 1 });
    expect(ownerView.nights?.busiest).toEqual([{ playedOn: "2027-11-02", games: 1, turns: 24 }]);
  });

  it("scopes its figures to the season asked for, and carries every season beside them", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.name)).players;
    const base = `/api/pods/${encodeURIComponent(created.pod.name)}`;
    const key = owner(created.ownerToken);

    await post(app, `${base}/games`, gameBody(players, { playedOn: "2027-05-02", bracket: 2 }), key);
    await post(app, `${base}/games`, gameBody(players, { playedOn: "2027-11-02", bracket: 4 }), key);

    const may = await asJson<PodStatisticsResponse>(await request(app, `${base}/statistics?season=2027-05`));
    expect(may.season).toBe("2027-05");
    expect(may.statistics.seasons.map((season) => season.seasonId)).toEqual(["2027-05"]);
    expect(may.statistics.brackets.filter((line) => line.games > 0)).toEqual([{ bracket: 2, games: 1 }]);
    expect(may.allTime.seasons.map((season) => season.seasonId)).toEqual(["2027-09", "2027-05"]);

    // With no season named, the page opens on the running season, because the pod has played in it.
    const running = await asJson<PodStatisticsResponse>(await request(app, `${base}/statistics`));
    expect(running.season).toBe("2027-09");
    expect(running.statistics.seasons.map((season) => season.seasonId)).toEqual(["2027-09"]);
    expect(running.allTime.seasons).toHaveLength(2);

    const all = await asJson<PodStatisticsResponse>(await request(app, `${base}/statistics?season=all`));
    expect(all.season).toBe("all");
    expect(all.statistics.seasons).toHaveLength(2);
    expect(all.statistics).toEqual(all.allTime);

    // A pod that has not played in the running season opens on the season of its latest game.
    const quiet = await createPod(app);
    await post(
      app,
      `/api/pods/${encodeURIComponent(quiet.pod.name)}/games`,
      gameBody((await roster(app, quiet.pod.name)).players, { playedOn: "2027-02-02" }),
      owner(quiet.ownerToken),
    );
    const rest = await asJson<PodStatisticsResponse>(
      await request(app, `/api/pods/${encodeURIComponent(quiet.pod.name)}/statistics`),
    );
    expect(rest.season).toBe("2027-01");
    expect(rest.statistics.seasons.map((season) => season.seasonId)).toEqual(["2027-01"]);
    expect(rest.allTime.seasons).toHaveLength(1);

    // A pod without games opens on every season, which is empty.
    const empty = await asJson<PodStatisticsResponse>(
      await request(app, `/api/pods/${encodeURIComponent((await createPod(app)).pod.name)}/statistics`),
    );
    expect(empty.season).toBe("all");
    expect(empty.statistics.seasons).toEqual([]);

    expect((await request(app, `${base}/statistics?season=soon`)).status).toBe(400);
  });

  it("answers 404 for an unknown pod", async () => {
    const { app } = setup();
    expect((await request(app, "/api/pods/nope/statistics")).status).toBe(404);
    expect((await request(app, "/api/pods/nope/overview")).status).toBe(404);
  });
});
