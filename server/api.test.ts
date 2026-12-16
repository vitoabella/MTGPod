import { describe, expect, it } from "vitest";

import type {
  AccessResponse,
  ApiError,
  CommanderCard,
  CommanderSearchResponse,
  CreatePodResponse,
  GameListResponse,
  PlayerListResponse,
  PlayerResponse,
  PodResponse,
  SaveGameResponse,
  StatsResponse,
} from "../shared/api";
import { createApp } from "./app";
import { ScryfallUnavailableError, type ScryfallClient } from "./scryfall";
import { createMemoryStore } from "./store-memory";
import { hashOwnerKey } from "./owner-key";

/** Local noon on a fixed day, so "today" and the current season are predictable. */
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const CURRENT_SEASON = "2026-09";

const atraxa: CommanderCard = {
  id: "cmd-atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{3}{W}{U}{B}{G}",
  typeLine: "Legendary Creature — Phyrexian Angel Horror",
  imageUrl: "https://cards.scryfall.io/small/front/a/b.jpg",
  artist: "Anthony Palumbo",
};

const krenko: CommanderCard = {
  id: "cmd-krenko",
  name: "Krenko, Mob Boss",
  colorIdentity: ["R"],
  manaCost: "{2}{R}{R}",
  typeLine: "Legendary Creature — Goblin Warrior",
  imageUrl: "https://cards.scryfall.io/small/front/c/d.jpg",
  artist: "Karl Kopinski",
};

type FakeScryfall = ScryfallClient & { lookups: string[]; searches: string[] };

function fakeScryfall(
  cards: CommanderCard[] = [atraxa, krenko],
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

function setup(options: { scryfall?: ScryfallClient; cards?: CommanderCard[] } = {}) {
  const store = createMemoryStore({ now: () => NOW });
  const scryfall = options.scryfall ?? fakeScryfall(options.cards);
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    scryfall,
    now: () => NOW,
  });
  return { app, store, scryfall };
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

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;

const owner = (key: string) => ({ "x-owner-key": key });

async function createPod(
  app: ReturnType<typeof createApp>,
  overrides: Record<string, unknown> = {},
): Promise<CreatePodResponse> {
  const response = await post(app, "/api/pods", {
    name: "Tuesday Pod",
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

async function roster(app: ReturnType<typeof createApp>, slug: string): Promise<PlayerListResponse> {
  const response = await request(app, `/api/pods/${slug}/players`);
  expect(response.status).toBe(200);
  return asJson<PlayerListResponse>(response);
}

function gameBody(players: PlayerListResponse["players"], overrides: Record<string, unknown> = {}) {
  return {
    playedOn: "2026-11-02",
    winnerId: players[0]?.id,
    table: players.slice(0, 3).map((player) => ({
      playerId: player.id,
      commanderCardId: player.commander?.id ?? null,
    })),
    flavor: ["One-sided win"],
    howWon: "Overrun on turn 8",
    oneSidedness: 4,
    notes: "Good game",
    ...overrides,
  };
}

describe("pods", () => {
  it("creates a pod and returns an owner key that only its holder can use", async () => {
    const { app, store } = setup();
    const created = await createPod(app);
    const { slug } = created.pod;

    expect(created.pod).toMatchObject({
      slug,
      name: "Tuesday Pod",
      tagline: "Games after work",
      isPrivate: false,
    });
    expect(created.pod.slug).toHaveLength(12);
    expect(created.pod.seasonIds).toContain(CURRENT_SEASON);
    expect(created.ownerToken.length).toBeGreaterThan(20);

    // Only the hash is stored.
    const pod = await store.findPodBySlug(slug);
    expect(pod?.ownerKeyHash).toBe(hashOwnerKey(created.ownerToken));
    expect(pod?.ownerKeyHash).not.toBe(created.ownerToken);

    const stranger = await asJson<AccessResponse>(await request(app, `/api/pods/${slug}/access`));
    expect(stranger).toEqual({ isOwner: false, canViewGames: true });

    const withKey = await asJson<AccessResponse>(
      await request(app, `/api/pods/${slug}/access`, { headers: owner(created.ownerToken) }),
    );
    expect(withKey).toEqual({ isOwner: true, canViewGames: true });

    const withWrongKey = await asJson<AccessResponse>(
      await request(app, `/api/pods/${slug}/access`, { headers: owner("not-the-key") }),
    );
    expect(withWrongKey.isOwner).toBe(false);

    const players = await roster(app, slug);
    const game = gameBody(players.players);

    const missing = await post(app, `/api/pods/${slug}/games`, game);
    expect(missing.status).toBe(401);
    expect((await asJson<ApiError>(missing)).code).toBe("owner_key_required");

    const wrong = await post(app, `/api/pods/${slug}/games`, game, owner("not-the-key"));
    expect(wrong.status).toBe(403);
    expect((await asJson<ApiError>(wrong)).code).toBe("not_owner");

    const saved = await post(app, `/api/pods/${slug}/games`, game, owner(created.ownerToken));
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
      name: "Crowded",
      tagline: null,
      isPrivate: false,
      players: Array.from({ length: 17 }, (_, index) => ({ name: `Player ${index}`, commanderCardId: null })),
    });
    expect(tooMany.status).toBe(400);
    expect((await asJson<ApiError>(tooMany)).fields).toHaveProperty("players");
  });

  it("refuses a commander id Scryfall does not know", async () => {
    const { app } = setup();

    const response = await post(app, "/api/pods", {
      name: "Mystery",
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
      name: "Offline",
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
    const players = (await roster(app, created.pod.slug)).players;

    await post(
      app,
      `/api/pods/${created.pod.slug}/games`,
      gameBody(players, { playedOn: "2026-05-10" }),
      owner(created.ownerToken),
    );
    await post(
      app,
      `/api/pods/${created.pod.slug}/games`,
      gameBody(players, { playedOn: "2026-11-02" }),
      owner(created.ownerToken),
    );

    const pod = await asJson<PodResponse>(await request(app, `/api/pods/${created.pod.slug}`));
    expect(pod.pod.seasonIds).toEqual(["2026-09", "2026-05"]);
  });
});

describe("access and private pods", () => {
  it("keeps a private pod's game log for its owner while its other pages stay public", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const { slug } = created.pod;
    const players = (await roster(app, slug)).players;

    await post(
      app,
      `/api/pods/${slug}/games`,
      gameBody(players),
      owner(created.ownerToken),
    );

    const strangerAccess = await asJson<AccessResponse>(await request(app, `/api/pods/${slug}/access`));
    expect(strangerAccess).toEqual({ isOwner: false, canViewGames: false });

    const ownerAccess = await asJson<AccessResponse>(
      await request(app, `/api/pods/${slug}/access`, { headers: owner(created.ownerToken) }),
    );
    expect(ownerAccess).toEqual({ isOwner: true, canViewGames: true });

    const games = await request(app, `/api/pods/${slug}/games`);
    expect(games.status).toBe(403);
    expect((await asJson<ApiError>(games)).code).toBe("private_games");

    const ownerGames = await request(app, `/api/pods/${slug}/games`, {
      headers: owner(created.ownerToken),
    });
    expect(ownerGames.status).toBe(200);
    expect((await asJson<GameListResponse>(ownerGames)).games).toHaveLength(1);

    const pod = await request(app, `/api/pods/${slug}`);
    expect(pod.status).toBe(200);

    const playersResponse = await request(app, `/api/pods/${slug}/players`);
    expect(playersResponse.status).toBe(200);

    const stats = await request(app, `/api/pods/${slug}/stats`);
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
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;

    const first = await post(
      app,
      url,
      gameBody(players, { playedOn: "2026-10-05", notes: "first recorded" }),
      owner(created.ownerToken),
    );
    expect(first.status).toBe(201);
    const second = await post(
      app,
      url,
      gameBody(players, { playedOn: "2026-09-20", notes: "second recorded" }),
      owner(created.ownerToken),
    );
    expect(second.status).toBe(201);

    // A game from an older season must not appear in this season.
    await post(
      app,
      url,
      gameBody(players, { playedOn: "2026-02-01", notes: "older season" }),
      owner(created.ownerToken),
    );

    const list = await asJson<GameListResponse>(await request(app, `${url}?season=2026-09`));
    expect(list.games.map((game) => game.notes)).toEqual(["second recorded", "first recorded"]);

    const older = await asJson<GameListResponse>(await request(app, `${url}?season=2026-01`));
    expect(older.games.map((game) => game.notes)).toEqual(["older season"]);

    const current = await asJson<GameListResponse>(await request(app, url));
    expect(current.games.map((game) => game.notes)).toEqual(["second recorded", "first recorded"]);

    const invalid = await request(app, `${url}?season=2026-13`);
    expect(invalid.status).toBe(400);
    expect((await asJson<ApiError>(invalid)).fields).toHaveProperty("season");
  });

  it("validates a game body with field-level errors", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;

    const response = await post(
      app,
      url,
      {
        playedOn: "2026-12-17",
        winnerId: "someone-else",
        table: [{ playerId: players[0]?.id, commanderCardId: null }],
        flavor: ["Not a tag"],
        howWon: "x".repeat(200),
        oneSidedness: 9,
        notes: "x".repeat(600),
      },
      owner(created.ownerToken),
    );

    expect(response.status).toBe(400);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("invalid");
    expect(Object.keys(error.fields ?? {})).toEqual(
      expect.arrayContaining(["playedOn", "winnerId", "table", "flavor", "howWon", "oneSidedness", "notes"]),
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
      gameBody(players, { playedOn: "2026-02-30" }),
      owner(created.ownerToken),
    );
    expect(notADay.status).toBe(400);
    expect((await asJson<ApiError>(notADay)).fields).toHaveProperty("playedOn");
  });

  it("saves the table's commanders and updates and deletes a game", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;
    const key = owner(created.ownerToken);

    const saved = await post(app, url, gameBody(players), key);
    expect(saved.status).toBe(201);
    const record = (await asJson<SaveGameResponse>(saved)).game;
    expect(record.table).toHaveLength(3);
    expect(record.table[0]?.commander?.name).toBe(atraxa.name);
    expect(record.table[2]?.commander).toBeNull();
    expect(record.flavor).toEqual(["One-sided win"]);

    const changed = await patch(
      app,
      `/api/pods/${created.pod.slug}/games/${record.id}`,
      gameBody(players, {
        playedOn: "2026-12-01",
        winnerId: players[1]?.id,
        flavor: ["Turn 1 Sol Ring"],
        table: [
          { playerId: players[1]?.id, commanderCardId: krenko.id },
          { playerId: players[2]?.id, commanderCardId: null },
        ],
      }),
      key,
    );
    expect(changed.status).toBe(200);
    const updated = (await asJson<SaveGameResponse>(changed)).game;
    expect(updated.id).toBe(record.id);
    expect(updated.playedOn).toBe("2026-12-01");
    expect(updated.winnerId).toBe(players[1]?.id);
    expect(updated.table.map((seat) => seat.playerId)).toEqual([players[1]?.id, players[2]?.id]);
    expect(updated.flavor).toEqual(["Turn 1 Sol Ring"]);

    const removed = await request(app, `/api/pods/${created.pod.slug}/games/${record.id}`, {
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
    const second = await createPod(app, { name: "Other Pod" });
    const players = (await roster(app, first.pod.slug)).players;

    const saved = await post(
      app,
      `/api/pods/${first.pod.slug}/games`,
      gameBody(players),
      owner(first.ownerToken),
    );
    const game = (await asJson<SaveGameResponse>(saved)).game;

    const strangerPodPatch = await patch(
      app,
      `/api/pods/${second.pod.slug}/games/${game.id}`,
      gameBody(players),
      owner(second.ownerToken),
    );
    expect(strangerPodPatch.status).toBe(404);

    const deleteFromOther = await request(app, `/api/pods/${second.pod.slug}/games/${game.id}`, {
      method: "DELETE",
      headers: owner(second.ownerToken),
    });
    expect(deleteFromOther.status).toBe(404);

    const missing = await request(app, `/api/pods/${first.pod.slug}/games/not-a-uuid`, {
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
    const url = `/api/pods/${created.pod.slug}/players`;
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
      `/api/pods/${created.pod.slug}/players/${player.id}`,
      { name: "Ben" },
      key,
    );
    expect(rename.status).toBe(409);
    expect((await asJson<ApiError>(rename)).code).toBe("conflict");

    const updated = await patch(
      app,
      `/api/pods/${created.pod.slug}/players/${player.id}`,
      { name: "Dee Two", commanderCardId: null },
      key,
    );
    expect(updated.status).toBe(200);
    const body = (await asJson<PlayerResponse>(updated)).player;
    expect(body.name).toBe("Dee Two");
    expect(body.commander).toBeNull();

    const rosterNow = await roster(app, created.pod.slug);
    expect(rosterNow.players.map((entry) => entry.name)).toEqual(["Ana", "Ben", "Cyd", "Dee Two"]);
  });

  it("validates a new player and requires the owner key", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${created.pod.slug}/players`;

    const invalidName = await post(app, url, { name: "   ", commanderCardId: null }, owner(created.ownerToken));
    expect(invalidName.status).toBe(400);
    expect((await asJson<ApiError>(invalidName)).fields).toHaveProperty("name");

    const anonymous = await post(app, url, { name: "Eve", commanderCardId: null });
    expect(anonymous.status).toBe(401);
  });

  it("answers 404 for players that are not on this pod", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: "Other Pod" });
    const firstRoster = (await roster(app, first.pod.slug)).players;
    const firstPlayer = firstRoster[0];

    const response = await patch(
      app,
      `/api/pods/${second.pod.slug}/players/${firstPlayer?.id}`,
      { name: "Taken over" },
      owner(second.ownerToken),
    );
    expect(response.status).toBe(404);

    const missing = await patch(
      app,
      `/api/pods/${first.pod.slug}/players/not-a-uuid`,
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

    await createPod(app, { name: "Second Pod" });
    // The second pod's commanders come from the cache, not Scryfall.
    expect(fake.lookups).toEqual([atraxa.id, krenko.id]);
  });
});

describe("saving a game twice", () => {
  it("returns the first game for a repeated key instead of saving a copy", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;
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
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;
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
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;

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
    const players = (await roster(app, created.pod.slug)).players;
    const url = `/api/pods/${created.pod.slug}/games`;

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
    const url = `/api/pods/${created.pod.slug}`;
    const key = owner(created.ownerToken);

    const changed = await patch(
      app,
      url,
      { name: "  Renamed Pod  ", tagline: "  New tagline  ", isPrivate: true },
      key,
    );
    expect(changed.status).toBe(200);
    const updated = (await asJson<PodResponse>(changed)).pod;
    expect(updated).toMatchObject({
      slug: created.pod.slug,
      name: "Renamed Pod",
      tagline: "New tagline",
      isPrivate: true,
    });

    // The owner key and slug did not change.
    const access = await asJson<AccessResponse>(await request(app, `${url}/access`, { headers: key }));
    expect(access).toEqual({ isOwner: true, canViewGames: true });

    // An empty or null tagline removes it.
    for (const tagline of ["", "   ", null]) {
      const cleared = await patch(app, url, { tagline }, key);
      expect(cleared.status).toBe(200);
      expect((await asJson<PodResponse>(cleared)).pod.tagline).toBeNull();
    }

    // Updating only the privacy leaves the other fields alone.
    const publicAgain = await patch(app, url, { isPrivate: false }, key);
    expect(publicAgain.status).toBe(200);
    const current = (await asJson<PodResponse>(publicAgain)).pod;
    expect(current).toMatchObject({ name: "Renamed Pod", tagline: null, isPrivate: false });

    const fetched = await asJson<PodResponse>(await request(app, url));
    expect(fetched.pod).toEqual(current);
  });

  it("validates the update and requires the owner key", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${created.pod.slug}`;
    const key = owner(created.ownerToken);

    const empty = await patch(app, url, {}, key);
    expect(empty.status).toBe(400);
    expect((await asJson<ApiError>(empty)).fields).toHaveProperty("body");

    const badBodies: Record<string, unknown>[] = [
      { name: "   " },
      { name: "x".repeat(61) },
      { tagline: "x".repeat(121) },
      { tagline: 5 },
      { isPrivate: "yes" },
    ];
    for (const body of badBodies) {
      const response = await patch(app, url, body, key);
      expect(response.status).toBe(400);
      const error = await asJson<ApiError>(response);
      expect(error.code).toBe("invalid");
      expect(Object.keys(error.fields ?? {})).toHaveLength(1);
    }

    const anonymous = await patch(app, url, { name: "No key" });
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("owner_key_required");

    const wrongKey = await patch(app, url, { name: "Wrong key" }, owner("not-the-key"));
    expect(wrongKey.status).toBe(403);
    expect((await asJson<ApiError>(wrongKey)).code).toBe("not_owner");

    const unknownPod = await patch(app, "/api/pods/doesnotexist", { name: "Nowhere" }, key);
    expect(unknownPod.status).toBe(404);
  });
});

describe("removing a player", () => {
  it("deletes a player who has never been seated in a game", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const url = `/api/pods/${created.pod.slug}/players`;
    const key = owner(created.ownerToken);

    const added = await post(app, url, { name: "Dee", commanderCardId: null }, key);
    const player = (await asJson<PlayerResponse>(added)).player;

    const removed = await request(app, `${url}/${player.id}`, { method: "DELETE", headers: key });
    expect(removed.status).toBe(204);

    const rosterNow = await roster(app, created.pod.slug);
    expect(rosterNow.players.map((entry) => entry.name)).toEqual(["Ana", "Ben", "Cyd"]);
  });

  it("refuses to delete a player who has played games", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const key = owner(created.ownerToken);
    const players = (await roster(app, created.pod.slug)).players;

    const saved = await post(
      app,
      `/api/pods/${created.pod.slug}/games`,
      gameBody(players),
      key,
    );
    expect(saved.status).toBe(201);

    const response = await request(
      app,
      `/api/pods/${created.pod.slug}/players/${players[0]?.id}`,
      { method: "DELETE", headers: key },
    );
    expect(response.status).toBe(409);
    const error = await asJson<ApiError>(response);
    expect(error.code).toBe("conflict");
    expect(error.error.toLowerCase()).toContain("games");
    expect(error.error.toLowerCase()).toContain("renamed");

    const rosterNow = await roster(app, created.pod.slug);
    expect(rosterNow.players).toHaveLength(3);
  });

  it("answers 404 for unknown or foreign players and requires the owner key", async () => {
    const { app } = setup();
    const first = await createPod(app);
    const second = await createPod(app, { name: "Other Pod" });
    const firstRoster = (await roster(app, first.pod.slug)).players;
    const firstPlayer = firstRoster[0];

    const anonymous = await request(
      app,
      `/api/pods/${first.pod.slug}/players/${firstPlayer?.id}`,
      { method: "DELETE" },
    );
    expect(anonymous.status).toBe(401);

    const unknownId = await request(
      app,
      `/api/pods/${first.pod.slug}/players/00000000-0000-4000-8000-000000000000`,
      { method: "DELETE", headers: owner(first.ownerToken) },
    );
    expect(unknownId.status).toBe(404);

    const foreign = await request(
      app,
      `/api/pods/${second.pod.slug}/players/${firstPlayer?.id}`,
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
