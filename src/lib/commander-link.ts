import type { CommanderCard } from "@shared/api";

/** Scryfall's own site. A card's address is only a link when it points there. */
const SCRYFALL_HOSTS = ["scryfall.com", "www.scryfall.com"];

/**
 * The address of a card's page on scryfall.com, as Scryfall gave it, or null
 * when the card has no address yet. The address is never guessed or built from
 * the picture's address: a card cached before the address was kept shows its
 * name without a link until it is fetched again.
 *
 * An address that is not an https address on scryfall.com is refused, so a
 * stored value cannot become a link to somewhere else.
 */
export function scryfallCardUrl(card: Pick<CommanderCard, "scryfallUri"> | null | undefined): string | null {
  const raw = card?.scryfallUri?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (!SCRYFALL_HOSTS.includes(url.hostname.toLowerCase())) return null;

  return raw;
}
