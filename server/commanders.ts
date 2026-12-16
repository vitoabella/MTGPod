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
  return {
    async resolve(ids) {
      const unique = [...new Set(ids)];
      const cards = new Map<string, CommanderCard>(
        (await store.commandersByIds(unique)).map((card) => [card.id, card]),
      );

      for (const id of unique) {
        if (cards.has(id)) continue;
        const card = await scryfall.cardById(id);
        if (!card) throw new UnknownCommanderError(id);
        cards.set(id, card);
        await store.saveCommander(card);
      }

      return cards;
    },

    search(query) {
      return scryfall.searchCommanders(query);
    },
  };
}
