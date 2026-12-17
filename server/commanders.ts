import type { CommanderCard } from "../shared/api";
import type { ScryfallClient } from "./scryfall";
import type { Store } from "./store";

/** The id is not a Scryfall card id. */
export class UnknownCommanderError extends Error {
  readonly cardId: string;

  constructor(cardId: string) {
    super(`Scryfall does not know the card ${cardId}.`);
    this.name = "UnknownCommanderError";
    this.cardId = cardId;
  }
}

export interface CommanderResolver {
  /** Full cards for these ids, from the cache first and Scryfall otherwise. */
  resolve(ids: readonly string[]): Promise<Map<string, CommanderCard>>;
  /**
   * Cards for showing. Missing ids stay missing, but a cached card that has no
   * set or no Scryfall address yet is fetched again so old cache rows catch up.
   */
  display(ids: readonly string[]): Promise<Map<string, CommanderCard>>;
  search(query: string): Promise<CommanderCard[]>;
}

/**
 * Resolves commander ids and fills the commanders cache. A lookup that fails
 * because Scryfall is down throws ScryfallUnavailableError; an id Scryfall does
 * not know throws UnknownCommanderError.
 */
export function createCommanderResolver(
  store: Pick<Store, "commandersByIds" | "saveCommander">,
  scryfall: ScryfallClient,
): CommanderResolver {
  async function load(ids: readonly string[], fetchMissing: boolean): Promise<Map<string, CommanderCard>> {
    const unique = [...new Set(ids)];
    const cards = new Map<string, CommanderCard>(
      (await store.commandersByIds(unique)).map((card) => [card.id, card]),
    );

    for (const id of unique) {
      const cached = cards.get(id);
      // Cards cached before set codes, Scryfall addresses or the art existed lack them; fetch those again.
      const stale =
        cached !== undefined &&
        (cached.setCode === null ||
          cached.setName === null ||
          cached.scryfallUri === null ||
          (cached.artUrl === null && cached.imageUrl !== null));
      if (cached && !stale) continue;
      if (!cached && !fetchMissing) continue;

      let card: CommanderCard | null;
      try {
        card = await scryfall.cardById(id);
      } catch (error) {
        // Keep showing the old row when Scryfall is unreachable; retry later.
        if (cached) continue;
        throw error;
      }

      if (!card) {
        if (cached) continue;
        throw new UnknownCommanderError(id);
      }

      cards.set(id, card);
      await store.saveCommander(card);
    }

    return cards;
  }

  return {
    resolve(ids) {
      return load(ids, true);
    },

    display(ids) {
      return load(ids, false);
    },

    search(query) {
      return scryfall.searchCommanders(query);
    },
  };
}
