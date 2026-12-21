import { describe, expect, it } from "vitest";

import type {
  AccountIdentity,
  ApiError,
  CommanderCard,
  CreatePodResponse,
  GameListResponse,
  GameRecord,
  PlayerListResponse,
  SaveGameResponse,
  SessionUser,
} from "../shared/api";
import { LIMITS } from "../shared/api";
import type { Accounts } from "./accounts";
import { createApp } from "./app";
import { buildGamesCsv } from "./history";
import type { ScryfallClient } from "./scryfall";
import type { StoredGame, StoredPlayer } from "./store";
import { createMemoryStore } from "./store-memory";

const NOW = new Date(2027, 11, 16, 12, 0, 0);

const USERS = {
  alice: { id: "user-alice", email: "alice@example.com", name: "Alice" },
  bob: { id: "user-bob", email: "bob@example.com", name: "Bob" },
  cara: { id: "user-cara", email: "cara@example.com", name: "Cara" },
} satisfies Record<string, SessionUser>;

const atraxa: CommanderCard = {
  id: "cmd-atraxa",
  name: "Atraxa, Praetors' Voice",
  colorIdentity: ["W", "U", "B", "G"],
  manaCost: "{3}{W}{U}{B}{G}",
  typeLine: "Legendary Creature — Phyrexian Angel Horror",
  imageUrl: null,
  artUrl: null,
  scryfallUri: null,
  artist: null,
  setCode: "2x2",
  setName: "Double Masters 2022",
};

const krenko: CommanderCard = {
  id: "cmd-krenko",
  name: "Krenko, Mob Boss",
  colorIdentity: ["R"],
  manaCost: "{2}{R}{R}",
  typeLine: "Legendary Creature — Goblin Warrior",
  imageUrl: null,
  artUrl: null,
  scryfallUri: null,
  artist: null,
  setCode: "m13",
  setName: "Magic 2013",
};

const IDENTITIES: Record<string, AccountIdentity> = {
  "user-alice": { displayName: "Alice", hashtag: "the_Archivist", accountId: "Alice#the_Archivist" },
  "user-bob": { displayName: "Bob", hashtag: "goblin", accountId: "Bob#goblin" },
  "user-cara": { displayName: "Cara", hashtag: "99", accountId: "Cara#99" },
};

function fakeAccounts(): Accounts {
  return {
    async sessionUser(headers) {
      const name = headers.get("x-test-user");
      if (!name) return null;
      return (USERS as Record<string, SessionUser>)[name] ?? null;
    },
    async profiles(ids) {
      const wanted = new Set(ids);
      return new Map(
        Object.values(USERS)
          .filter((user) => wanted.has(user.id))
          .map((user) => [user.id, user]),
      );
    },
    async userByEmail(email) {
      const wanted = email.trim().toLowerCase();
      return Object.values(USERS).find((user) => user.email.toLowerCase() === wanted) ?? null;
    },
    async userByAccountId(accountId) {
      const wanted = accountId.trim().toLowerCase();
      const user = Object.values(USERS).find(
        (entry) => IDENTITIES[entry.id]?.accountId.toLowerCase() === wanted,
      );
      return user ?? null;
    },
    async identities(ids) {
      const wanted = new Set(ids);
      const found = new Map<string, AccountIdentity>();
      for (const user of Object.values(USERS)) {
        const identity = IDENTITIES[user.id];
        if (identity && wanted.has(user.id)) found.set(user.id, identity);
      }
      return found;
    },
    async identity(userId) {
      return IDENTITIES[userId] ?? null;
    },
    async accountIdTaken(accountId) {
      const wanted = accountId.trim().toLowerCase();
      return Object.values(IDENTITIES).some((entry) => entry.accountId.toLowerCase() === wanted);
    },
    async rename() {
      return { ok: false, taken: true };
    },
    async carryOverOldHandles() {
      return 0;
    },
    async countAccounts() {
      return 0;
    },
  };
}

const scryfall: ScryfallClient = {
  async searchCommanders() {
    return [atraxa, krenko];
  },
  async cardById(id) {
    return [atraxa, krenko].find((card) => card.id === id) ?? null;
  },
};

function setup() {
  const store = createMemoryStore({ now: () => NOW });
  const app = createApp({
    db: { query: async () => ({ rows: [] }) },
    store,
    scryfall,
    accounts: fakeAccounts(),
    now: () => NOW,
  });
  return { app, store };
}

const asJson = async <T>(response: Response): Promise<T> => (await response.json()) as T;
const owner = (key: string) => ({ "x-owner-key": key });
const asUser = (name: keyof typeof USERS) => ({ "x-test-user": name });

function request(app: ReturnType<typeof createApp>, path: string, init: RequestInit = {}) {
  return app.request(path, init);
}

function post(
  app: ReturnType<typeof createApp>,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return request(app, path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function createPod(
  app: ReturnType<typeof createApp>,
  overrides: Record<string, unknown> = {},
): Promise<CreatePodResponse> {
  const response = await post(app, "/api/pods", {
    name: "History_Pod#Pod",
    tagline: null,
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

function seats(
  players: PlayerListResponse["players"],
  specs: { player: number; commander: CommanderCard | null; solRing?: boolean }[],
) {
  return specs.map((spec) => ({
    playerId: players[spec.player]?.id,
    commanderCardId: spec.commander?.id ?? null,
    turnOneSolRing: spec.solRing ?? false,
  }));
}

async function saveGame(
  app: ReturnType<typeof createApp>,
  podName: string,
  token: string,
  body: unknown,
): Promise<SaveGameResponse> {
  const response = await post(app, `/api/pods/${encodeURIComponent(podName)}/games`, body, owner(token));
  expect(response.status).toBe(201);
  return asJson<SaveGameResponse>(response);
}

type Seed = {
  app: ReturnType<typeof createApp>;
  store: ReturnType<typeof createMemoryStore>;
  created: CreatePodResponse;
  players: PlayerListResponse["players"];
  a: SaveGameResponse;
  b: SaveGameResponse;
  c: SaveGameResponse;
};

async function seed(): Promise<Seed> {
  const { app, store } = setup();
  const created = await createPod(app);
  const players = (await roster(app, created.pod.name)).players;

  const a = await saveGame(app, created.pod.name, created.ownerToken, {
    playedOn: "2027-11-02",
    winnerId: players[0]?.id,
    table: seats(players, [
      { player: 0, commander: atraxa },
      { player: 1, commander: krenko },
      { player: 2, commander: null },
    ]),
    howWon: null,
    oneSidedness: 2,
    notes: "first night",
    turnCount: 8,
    bracket: 3,
  });

  const b = await saveGame(app, created.pod.name, created.ownerToken, {
    playedOn: "2027-05-10",
    winnerId: players[1]?.id,
    table: seats(players, [
      { player: 0, commander: null },
      { player: 1, commander: krenko },
    ]),
    howWon: "Long game",
    oneSidedness: 1,
    notes: "mulligan story",
    turnCount: 15,
    bracket: 2.4,
  });

  const c = await saveGame(app, created.pod.name, created.ownerToken, {
    playedOn: "2027-09-20",
    winnerId: players[2]?.id,
    table: seats(players, [
      { player: 0, commander: atraxa },
      { player: 2, commander: null, solRing: true },
    ]),
    howWon: "Combo",
    oneSidedness: 5,
    notes: "short",
    turnCount: 6,
    bracket: 5,
  });

  return { app, store, created, players, a, b, c };
}

function historyUrl(podName: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  return `/api/pods/${encodeURIComponent(podName)}/games${query ? `?${query}` : ""}`;
}

async function history(
  app: ReturnType<typeof createApp>,
  podName: string,
  params: Record<string, string> = {},
  headers: Record<string, string> = {},
): Promise<GameRecord[]> {
  const response = await request(app, historyUrl(podName, params), { headers });
  expect(response.status).toBe(200);
  return (await asJson<GameListResponse>(response)).games;
}

const ids = (games: GameRecord[]) => games.map((game) => game.id);

/** A small CSV reader that understands quoted fields and embedded line breaks. */
function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    if (quoted) {
      if (char === '"') {
        if (clean[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" && clean[index + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      index += 1;
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const HEADER = [
  "Game",
  "Date",
  "Season",
  "Turns",
  "Bracket",
  "Winner",
  "Table",
  "Commanders",
  "Turn 1 Sol Ring",
  "How it was won",
  "One-sidedness",
  "Notes",
  "Trophies",
  "Recorded at",
];

describe("game history", () => {
  it("defaults to the current season and keeps the recorded order", async () => {
    const { app, created, a, c } = await seed();
    expect(ids(await history(app, created.pod.name))).toEqual([c.game.id, a.game.id]);
  });

  it("reads all seasons and a named season", async () => {
    const { app, created, a, b, c } = await seed();

    expect(ids(await history(app, created.pod.name, { season: "all" }))).toEqual([
      c.game.id,
      b.game.id,
      a.game.id,
    ]);
    expect(ids(await history(app, created.pod.name, { season: "2027-05" }))).toEqual([b.game.id]);
    expect(ids(await history(app, created.pod.name, { season: "2027-09" }))).toEqual([
      c.game.id,
      a.game.id,
    ]);

    const invalid = await request(app, historyUrl(created.pod.name, { season: "2027-07" }));
    expect(invalid.status).toBe(400);
    expect((await asJson<ApiError>(invalid)).fields).toHaveProperty("season");
  });

  it("searches names, commanders, stories and notes, but not flavor words", async () => {
    const { app, created, a, b, c } = await seed();
    const search = (q: string) => history(app, created.pod.name, { season: "all", q });

    expect(ids(await search("atraxa"))).toEqual([c.game.id, a.game.id]);
    expect(ids(await search("KRENKO"))).toEqual([b.game.id, a.game.id]);
    expect(ids(await search("mulligan"))).toEqual([b.game.id]);
    expect(ids(await search("combo"))).toEqual([c.game.id]);
    expect(ids(await search("first night"))).toEqual([a.game.id]);
    expect(ids(await search("  atraxa   combo  "))).toEqual([c.game.id]);
    expect(ids(await search("nothing matches this"))).toEqual([]);
    // A marked game is found through its player's name, but not the words of the mark.
    expect(ids(await search("cyd"))).toEqual([c.game.id, a.game.id]);
    expect(ids(await search("sol ring"))).toEqual([]);

    const tooLong = await request(
      app,
      historyUrl(created.pod.name, { q: "x".repeat(LIMITS.gameSearch + 1) }),
    );
    expect(tooLong.status).toBe(400);
    expect((await asJson<ApiError>(tooLong)).fields).toHaveProperty("q");
  });

  it("filters by player and turn counts, and ignores the old flavor parameter", async () => {
    const { app, created, players, a, b, c } = await seed();
    const all = (params: Record<string, string>) =>
      history(app, created.pod.name, { season: "all", ...params });

    expect(ids(await all({ player: players[1]?.id ?? "" }))).toEqual([b.game.id, a.game.id]);
    expect(ids(await all({ player: "00000000-0000-4000-8000-000000000000" }))).toEqual([]);
    // The API no longer has a flavor filter, so an old link's parameter changes nothing.
    expect(ids(await all({ flavor: "Turn 1 Sol Ring" }))).toEqual([c.game.id, b.game.id, a.game.id]);

    expect(ids(await all({ minTurn: "8" }))).toEqual([b.game.id, a.game.id]);
    expect(ids(await all({ maxTurn: "8" }))).toEqual([c.game.id, a.game.id]);
    expect(ids(await all({ minTurn: "7", maxTurn: "10" }))).toEqual([a.game.id]);

    const invalidCases: Record<string, string>[] = [
      { minTurn: "0" },
      { maxTurn: "100" },
      { minTurn: "1.5" },
      { maxTurn: "many" },
    ];
    for (const params of invalidCases) {
      const response = await request(app, historyUrl(created.pod.name, params));
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toBeDefined();
    }
  });

  it("filters by the winner, the commanders and the one-sidedness range", async () => {
    const { app, created, players, a, b, c } = await seed();
    const all = (params: Record<string, string>) =>
      history(app, created.pod.name, { season: "all", ...params });

    expect(ids(await all({ winner: players[0]?.id ?? "" }))).toEqual([a.game.id]);
    expect(ids(await all({ winner: players[1]?.id ?? "" }))).toEqual([b.game.id]);
    expect(ids(await all({ winner: "00000000-0000-4000-8000-000000000000" }))).toEqual([]);

    // Atraxa won Ana's game; Krenko won Ben's, and sat at the table in Ana's too.
    expect(ids(await all({ winnerCommander: atraxa.id }))).toEqual([a.game.id]);
    expect(ids(await all({ winnerCommander: krenko.id }))).toEqual([b.game.id]);
    expect(ids(await all({ commander: atraxa.id }))).toEqual([c.game.id, a.game.id]);
    expect(ids(await all({ commander: krenko.id }))).toEqual([b.game.id, a.game.id]);
    expect(ids(await all({ winner: players[0]?.id ?? "", commander: krenko.id }))).toEqual([a.game.id]);

    expect(ids(await all({ minOneSidedness: "2" }))).toEqual([c.game.id, a.game.id]);
    expect(ids(await all({ maxOneSidedness: "2" }))).toEqual([b.game.id, a.game.id]);
    expect(ids(await all({ minOneSidedness: "3" }))).toEqual([c.game.id]);
    expect(ids(await all({ minOneSidedness: "1", maxOneSidedness: "1" }))).toEqual([b.game.id]);

    const outOfRange: Record<string, string>[] = [
      { minOneSidedness: "0" },
      { maxOneSidedness: "6" },
      { minOneSidedness: "1.5" },
    ];
    for (const params of outOfRange) {
      const response = await request(app, historyUrl(created.pod.name, params));
      expect(response.status).toBe(400);
      expect((await asJson<ApiError>(response)).fields).toBeDefined();
    }
  });

  it("lists every commander the pod has played for the filters, whatever season is shown", async () => {
    const { app, created } = await seed();

    // Only Ben's game was played in May–August, but the filters still offer Atraxa.
    const response = await request(app, historyUrl(created.pod.name, { season: "2027-05" }));
    expect(response.status).toBe(200);
    const body = await asJson<GameListResponse>(response);
    expect(body.games).toHaveLength(1);
    expect(body.commanders.map((card) => card.id)).toEqual([atraxa.id, krenko.id]);
  });

  it("sorts every way", async () => {
    const { app, created, a, b, c } = await seed();
    const sorted = async (sort: string) =>
      ids(await history(app, created.pod.name, { season: "all", sort }));

    expect(await sorted("newest")).toEqual([a.game.id, c.game.id, b.game.id]);
    expect(await sorted("oldest")).toEqual([b.game.id, c.game.id, a.game.id]);
    expect(await sorted("longest")).toEqual([b.game.id, a.game.id, c.game.id]);
    expect(await sorted("fewest-turns")).toEqual([c.game.id, a.game.id, b.game.id]);
    expect(await sorted("closest")).toEqual([b.game.id, a.game.id, c.game.id]);
    expect(await sorted("wildest")).toEqual([c.game.id, a.game.id, b.game.id]);

    const invalid = await request(app, historyUrl(created.pod.name, { sort: "random" }));
    expect(invalid.status).toBe(400);
    expect((await asJson<ApiError>(invalid)).fields).toHaveProperty("sort");
  });

  it("keeps a private pod's games for its owner and members", async () => {
    const { app } = setup();
    const created = await createPod(app, { isPrivate: true });
    const players = (await roster(app, created.pod.name)).players;
    await saveGame(app, created.pod.name, created.ownerToken, {
      playedOn: "2027-11-02",
      winnerId: players[0]?.id,
      table: seats(players, [
        { player: 0, commander: null },
        { player: 1, commander: null },
      ]),
      howWon: null,
      oneSidedness: 3,
      notes: null,
      turnCount: 8,
      bracket: 3,
    });

    const stranger = await request(app, historyUrl(created.pod.name, { season: "all" }));
    expect(stranger.status).toBe(403);
    expect((await asJson<ApiError>(stranger)).code).toBe("private_games");

    const ownerView = await request(app, historyUrl(created.pod.name, { season: "all" }), {
      headers: owner(created.ownerToken),
    });
    expect(ownerView.status).toBe(200);

    // Bob claims a name and becomes a member.
    const ben = players[1];
    if (!ben) throw new Error("missing Ben");
    const link = await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}/claim-link`,
      {},
      owner(created.ownerToken),
    );
    const token = (await asJson<{ claimToken: string }>(link)).claimToken;
    await post(
      app,
      `/api/pods/${encodeURIComponent(created.pod.name)}/players/${ben.id}/claim`,
      {},
      { ...asUser("bob"), "x-claim-token": token },
    );

    const memberView = await request(app, historyUrl(created.pod.name, { season: "all" }), {
      headers: asUser("bob"),
    });
    expect(memberView.status).toBe(200);
  });
});

describe("the CSV export", () => {
  it("writes the header, every season, oldest first and the asked columns", async () => {
    const { app, store, created, a, b, c } = await seed();
    const pod = await store.findPodByName(created.pod.name);
    if (!pod) throw new Error("missing pod");

    // A high step, to show the trophy name with its step.
    await store.awardStep({
      podId: pod.id,
      trophyId: "the-99",
      owner: "pod",
      playerId: null,
      ownerKey: "pod",
      tier: 2,
      gameId: a.game.id,
      earnedAt: NOW,
      fromArchive: false,
    });

    const response = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/export.csv`, {
      headers: owner(created.ownerToken),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-type")).toContain("charset=utf-8");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("content-disposition")).toContain(`${created.pod.name}-games.csv`);

    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);

    const rows = parseCsv(text);
    expect(rows[0]).toEqual(HEADER);
    expect(rows).toHaveLength(4);
    expect(rows.slice(1).map((row) => row[1])).toEqual(["2027-05-10", "2027-09-20", "2027-11-02"]);

    const [, bRow, cRow, aRow] = rows;
    expect(bRow?.[0]).toBe(b.game.id);
    expect(bRow?.[2]).toBe("May–Aug 2027");
    expect(bRow?.[3]).toBe("15");
    // A bracket between the whole ones is written with its tenth.
    expect(bRow?.[4]).toBe("2.4");
    expect(bRow?.[5]).toBe("Ben");
    expect(bRow?.[6]).toBe("Ana | Ben");
    expect(bRow?.[7]).toBe("Ben: Krenko, Mob Boss");
    expect(bRow?.[8]).toBe("");
    expect(bRow?.[9]).toBe("Long game");
    expect(bRow?.[10]).toBe("1");
    expect(bRow?.[11]).toBe("mulligan story");
    expect(bRow?.[12]).toContain("First Win (step 0)");
    expect(bRow?.[13]).toBe(b.game.createdAt);

    expect(cRow?.[0]).toBe(c.game.id);
    expect(cRow?.[2]).toBe("Sep–Dec 2027");
    expect(cRow?.[4]).toBe("5");
    expect(cRow?.[7]).toBe("Ana: Atraxa, Praetors' Voice");
    // The player who had the Sol Ring is named.
    expect(cRow?.[8]).toBe("Cyd");
    expect(cRow?.[9]).toBe("Combo");
    expect(cRow?.[10]).toBe("5");
    expect(cRow?.[12]).toContain("First Win (step 0)");

    expect(aRow?.[0]).toBe(a.game.id);
    expect(aRow?.[4]).toBe("3");
    expect(aRow?.[6]).toBe("Ana | Ben | Cyd");
    expect(aRow?.[7]).toBe("Ana: Atraxa, Praetors' Voice | Ben: Krenko, Mob Boss");
    expect(aRow?.[12]).toContain("Rule 0 (step 0)");
    expect(aRow?.[12]).toContain("The 99 (step 2)");
  });

  it("names the players who had a Sol Ring, and says when an old game only carried the tag", () => {
    const roster: StoredPlayer[] = [
      {
        id: "ana",
        podId: "pod",
        name: "Ana",
        tagline: null,
        accent: null,
        commanderCardId: null,
        accountId: null,
        claimedAt: null,
        isCreator: false,
        points: 0,
        claimTokenHash: null,
        claimTokenCreatedAt: null,
        createdAt: NOW,
      },
      {
        id: "ben",
        podId: "pod",
        name: "Ben",
        tagline: null,
        accent: null,
        commanderCardId: null,
        accountId: null,
        claimedAt: null,
        isCreator: false,
        points: 0,
        claimTokenHash: null,
        claimTokenCreatedAt: null,
        createdAt: NOW,
      },
    ];

    const game = (id: string, playedOn: string, marks: [boolean, boolean], flavor: string[]): StoredGame => ({
      id,
      podId: "pod",
      playedOn,
      winnerId: "ana",
      flavor,
      howWon: null,
      notes: null,
      oneSidedness: null,
      turnCount: 8,
      bracket: null,
      idempotencyKey: null,
      createdAt: NOW,
      updatedAt: NOW,
      table: ["ana", "ben"].map((playerId, position) => ({
        playerId,
        commanderCardId: null,
        turnOneSolRing: marks[position] ?? false,
        position,
      })),
    });

    const csv = buildGamesCsv({
      roster,
      // An old game with only the tag has no player recorded; a new game marks Ben.
      games: [
        game("legacy", "2027-09-20", [false, false], ["Turn 1 Sol Ring"]),
        game("marked", "2027-10-01", [false, true], []),
      ],
      cards: new Map(),
      awardsByGame: new Map(),
    });

    const rows = parseCsv(csv);
    expect(rows[0]?.[8]).toBe("Turn 1 Sol Ring");
    expect(rows[1]?.[8]).toBe("Player not recorded (old game tagged Turn 1 Sol Ring)");
    expect(rows[2]?.[8]).toBe("Ben");
  });

  it("quotes commas, quotes and line breaks and guards formulas", async () => {
    const { app } = setup();
    const created = await createPod(app, {
      players: [
        { name: "=Ana", commanderCardId: atraxa.id },
        { name: "O'Brien, Jr.", commanderCardId: krenko.id },
        { name: "Cyd", commanderCardId: null },
      ],
    });
    const players = (await roster(app, created.pod.name)).players;

    await saveGame(app, created.pod.name, created.ownerToken, {
      playedOn: "2027-11-02",
      winnerId: players[0]?.id,
      table: seats(players, [
        { player: 0, commander: null },
        { player: 1, commander: null },
        { player: 2, commander: null },
      ]),
      howWon: "@mention",
      oneSidedness: 3,
      notes: "+plus",
      turnCount: 8,
      bracket: 3,
    });
    await saveGame(app, created.pod.name, created.ownerToken, {
      playedOn: "2027-11-03",
      winnerId: players[1]?.id,
      table: seats(players, [
        { player: 0, commander: null },
        { player: 1, commander: null },
      ]),
      howWon: "=formula",
      oneSidedness: 3,
      notes: '-minus, "quoted"\nsecond line',
      turnCount: 9,
      bracket: 3,
    });

    const response = await request(app, `/api/pods/${encodeURIComponent(created.pod.name)}/export.csv`, {
      headers: owner(created.ownerToken),
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    const rows = parseCsv(text);
    expect(rows).toHaveLength(3);

    const first = rows[1];
    const second = rows[2];
    expect(first?.[5]).toBe("'=Ana");
    expect(first?.[6]).toBe("'=Ana | O'Brien, Jr. | Cyd");
    expect(first?.[9]).toBe("'@mention");
    expect(first?.[11]).toBe("'+plus");

    expect(second?.[5]).toBe("O'Brien, Jr.");
    expect(second?.[9]).toBe("'=formula");
    expect(second?.[11]).toBe(`'-minus, "quoted"\nsecond line`);
    // The raw file doubles the inner quotes.
    expect(text).toContain('""quoted""');
  });

  it("lets the owner key, owners and recorders export, and refuses others", async () => {
    const { app } = setup();
    const created = await createPod(app);
    const exportUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/export.csv`;

    const byKey = await request(app, exportUrl, { headers: owner(created.ownerToken) });
    expect(byKey.status).toBe(200);

    const anonymous = await request(app, exportUrl);
    expect(anonymous.status).toBe(401);
    expect((await asJson<ApiError>(anonymous)).code).toBe("owner_key_required");

    const wrongKey = await request(app, exportUrl, { headers: owner("wrong-key") });
    expect(wrongKey.status).toBe(403);
    expect((await asJson<ApiError>(wrongKey)).code).toBe("not_owner");

    const membersUrl = `/api/pods/${encodeURIComponent(created.pod.name)}/members`;
    await post(app, membersUrl, { email: USERS.bob.email, role: "recorder" }, owner(created.ownerToken));
    await post(app, membersUrl, { email: USERS.cara.email, role: "member" }, owner(created.ownerToken));

    const recorder = await request(app, exportUrl, { headers: asUser("bob") });
    expect(recorder.status).toBe(200);

    const member = await request(app, exportUrl, { headers: asUser("cara") });
    expect(member.status).toBe(403);
    expect((await asJson<ApiError>(member)).code).toBe("not_allowed");
  });
});
