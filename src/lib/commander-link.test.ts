import { describe, expect, it } from "vitest";

import { scryfallCardUrl } from "./commander-link";

const page = "https://scryfall.com/card/2x2/205/atraxa-praetors-voice?utm_source=api";

describe("a commander's page on scryfall.com", () => {
  it("is the address Scryfall gave for the card, unchanged", () => {
    expect(scryfallCardUrl({ scryfallUri: page })).toBe(page);
  });

  it("gives no link for a card cached before addresses were kept", () => {
    expect(scryfallCardUrl({ scryfallUri: null })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "   " })).toBeNull();
    expect(scryfallCardUrl(null)).toBeNull();
    expect(scryfallCardUrl(undefined)).toBeNull();
  });

  it("refuses an address that would link somewhere else", () => {
    expect(scryfallCardUrl({ scryfallUri: "javascript:alert(1)" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "http://scryfall.com/card/2x2/205" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "https://example.com/card/2x2/205" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "https://scryfall.com.example.com/card/2x2/205" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "not an address" })).toBeNull();
    expect(scryfallCardUrl({ scryfallUri: "/card/2x2/205" })).toBeNull();
  });

  it("is never built from the picture's address", () => {
    const picture = "https://cards.scryfall.io/small/front/a/b.jpg";
    expect(scryfallCardUrl({ scryfallUri: picture })).toBeNull();
  });
});
