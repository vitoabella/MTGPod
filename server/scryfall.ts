/**
 * A small Scryfall client that follows their API rules:
 *
 * - Every request names the app in its User-Agent and sends an Accept header.
 * - Search is limited to 2 requests per second, card lookups to 10 per second.
 * - 429 and 5xx answers are retried with a backoff before giving up.
 * - The only things we ever send are the search text and card ids.
 *
 * See https://scryfall.com/docs/api and https://scryfall.com/docs/api/rate-limits.
 */
import type { CommanderCard, ManaColor } from "../shared/api";
import { LIMITS } from "../shared/api";

export const SCRYFALL_BASE_URL = "https://api.scryfall.com";
export const SCRYFALL_USER_AGENT = "MTGPod/1.0";

/** How many search results the commander picker shows. */
export const COMMANDER_SEARCH_LIMIT = 20;

/** Scryfall did not answer, or asked us to come back later. */
export class ScryfallUnavailableError extends Error {
  constructor() {
    super("Scryfall is not answering right now.");
    this.name = "ScryfallUnavailableError";
  }
}

export interface ScryfallClient {
  /** Cards whose names match the text, best-known first. */
  searchCommanders(query: string): Promise<CommanderCard[]>;
  /** The card with this Scryfall id, or null when Scryfall does not know it. */
  cardById(id: string): Promise<CommanderCard | null>;
}

/** A client for tests and for setups without network access: every lookup is a 503. */
export function createUnavailableScryfallClient(): ScryfallClient {
  return {
    async searchCommanders() {
      throw new ScryfallUnavailableError();
    },
    async cardById() {
      throw new ScryfallUnavailableError();
    },
  };
}

type ImageUris = { small?: string; art_crop?: string };

type CardFaceJson = {
  mana_cost?: string;
  type_line?: string;
  image_uris?: ImageUris;
  artist?: string;
};

type CardJson = {
  id?: string;
  name?: string;
  color_identity?: string[];
  mana_cost?: string;
  type_line?: string;
  image_uris?: ImageUris;
  card_faces?: CardFaceJson[];
  artist?: string;
  set?: string;
  set_name?: string;
  /** The address of the card's page on scryfall.com, for example
   * "https://scryfall.com/card/2x2/205/atraxa-praetors-voice?utm_source=api". */
  scryfall_uri?: string;
};

const MANA_COLORS: readonly ManaColor[] = ["W", "U", "B", "R", "G"];

function colorIdentity(colors: unknown): ManaColor[] {
  if (!Array.isArray(colors)) return [];
  const present = new Set(colors.filter((color): color is string => typeof color === "string"));
  return MANA_COLORS.filter((color) => present.has(color));
}

function valueOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Turns a Scryfall card object into the card the app stores and shows. */
export function toCommanderCard(json: unknown): CommanderCard | null {
  if (typeof json !== "object" || json === null) return null;
  const card = json as CardJson;
  if (typeof card.id !== "string" || typeof card.name !== "string") return null;

  const front = card.card_faces?.[0];
  // A double-faced card keeps its imagery, cost and artist on the front face.
  const imageUrl = valueOrNull(card.image_uris?.small) ?? valueOrNull(front?.image_uris?.small);
  // Scryfall's own crop of the art, with no frame and no text, for showing a commander's art.
  const artUrl = valueOrNull(card.image_uris?.art_crop) ?? valueOrNull(front?.image_uris?.art_crop);
  const manaCost = valueOrNull(card.mana_cost) ?? valueOrNull(front?.mana_cost);
  const typeLine = valueOrNull(card.type_line) ?? valueOrNull(front?.type_line);
  const artist = valueOrNull(card.artist) ?? valueOrNull(front?.artist);

  return {
    id: card.id,
    name: card.name,
    colorIdentity: colorIdentity(card.color_identity),
    manaCost,
    typeLine,
    imageUrl,
    artUrl,
    scryfallUri: valueOrNull(card.scryfall_uri),
    artist,
    setCode: valueOrNull(card.set),
    setName: valueOrNull(card.set_name),
  };
}

/**
 * Scryfall's syntax treats words as operators. The text is searched as a name
 * phrase, and quotes and backslashes are stripped so it cannot become syntax.
 */
export function commanderSearchQuery(text: string): string {
  const term = text
    .replace(/["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LIMITS.commanderQuery);
  if (term.length === 0) return "";
  return `name:"${term}" is:commander game:paper`;
}

/** Spreads requests over the allowed rate: 500ms for search, 100ms for lookups. */
class Gate {
  private nextAt = 0;

  constructor(private readonly intervalMs: number) {}

  async pass(): Promise<void> {
    const now = Date.now();
    const wait = this.nextAt - now;
    this.nextAt = Math.max(now, this.nextAt) + this.intervalMs;
    if (wait > 0) await sleep(wait);
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const backoff = (attempt: number) => 500 * 2 ** attempt;

export interface ScryfallOptions {
  baseUrl?: string;
  timeoutMs?: number;
}

export function createScryfallClient(options: ScryfallOptions = {}): ScryfallClient {
  const baseUrl = options.baseUrl ?? SCRYFALL_BASE_URL;
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const timeoutMs = options.timeoutMs ?? 5000;

  const searchGate = new Gate(500);
  const cardGate = new Gate(100);

  const headers = {
    "User-Agent": SCRYFALL_USER_AGENT,
    Accept: "*/*",
  };

  async function fetchWithTimeout(url: URL): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  /** Fetches JSON, retrying rate limits and server errors a few times. */
  async function getJson(url: URL, gate: Gate): Promise<{ status: number; body: unknown }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await gate.pass();

      let response: Response;
      try {
        response = await fetchWithTimeout(url);
      } catch {
        await sleep(backoff(attempt));
        continue;
      }

      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const pause =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2000)
            : backoff(attempt);
        await sleep(pause);
        continue;
      }

      if (!response.ok) return { status: response.status, body: undefined };

      try {
        return { status: response.status, body: await response.json() };
      } catch {
        throw new ScryfallUnavailableError();
      }
    }

    throw new ScryfallUnavailableError();
  }

  return {
    async searchCommanders(query) {
      const q = commanderSearchQuery(query);
      if (q.length === 0) return [];

      const url = new URL("cards/search", base);
      url.searchParams.set("q", q);
      url.searchParams.set("order", "edhrec");
      url.searchParams.set("unique", "cards");

      const { status, body } = await getJson(url, searchGate);
      // A search with no matches is a 404 from Scryfall, not a failure.
      if (status === 404) return [];
      // Other client errors mean the query itself was rejected; show no results.
      if (status >= 400 && status < 500) return [];
      if (status !== 200) throw new ScryfallUnavailableError();

      const data = (body as { data?: unknown } | undefined)?.data;
      if (!Array.isArray(data)) return [];

      const cards: CommanderCard[] = [];
      for (const entry of data) {
        const card = toCommanderCard(entry);
        if (card) cards.push(card);
        if (cards.length === COMMANDER_SEARCH_LIMIT) break;
      }
      return cards;
    },

    async cardById(id) {
      const url = new URL(`cards/${encodeURIComponent(id)}`, base);
      const { status, body } = await getJson(url, cardGate);
      // Scryfall answers 404 for ids it doesn't know; that is a user mistake, not an outage.
      if (status >= 400 && status < 500) return null;
      if (status !== 200) throw new ScryfallUnavailableError();
      return toCommanderCard(body);
    },
  };
}
