import { describe, expect, it } from "vitest";

import {
  GOOGLE_FALLBACK_NAME,
  GOOGLE_NUMBER_MAX,
  GOOGLE_NUMBER_MIN,
  googleAccountNames,
  googleDisplayName,
  googleHashtag,
  googleNamesProblem,
  randomGoogleNumber,
  splitFullName,
} from "./google-name";
import { DISPLAY_NAME_MAX, HASHTAG_MAX } from "./account-name";

describe("a Google name", () => {
  it("splits a whole name into its first and last word", () => {
    expect(splitFullName("  Ada   Lovelace ")).toEqual({ given: "Ada", family: "Lovelace" });
    expect(splitFullName("Ada King, Countess of Lovelace")).toEqual({
      given: "Ada",
      family: "Lovelace",
    });
    expect(splitFullName("Cher")).toEqual({ given: "Cher", family: "" });
    expect(splitFullName("   ")).toEqual({ given: "", family: "" });
  });

  it("takes the last name as the display name and the first name, then a number, as the hashtag name", () => {
    const names = googleAccountNames({ name: "Ada Lovelace" }, 482);
    expect(names).toEqual({
      displayName: "Lovelace",
      hashtag: "Ada482",
      accountId: "Lovelace#Ada482",
    });
  });

  it("prefers the parts Google gives on their own to the words of the whole name", () => {
    const name = { name: "Augusta Ada King, Countess of Lovelace", givenName: "Ada", familyName: "Lovelace" };
    expect(googleAccountNames(name, 7)).toEqual({
      displayName: "Lovelace",
      hashtag: "Ada7",
      accountId: "Lovelace#Ada7",
    });
  });

  it("keeps a last name of several words", () => {
    const name = { name: "Ada van der Berg", givenName: "Ada", familyName: "van der Berg" };
    expect(googleAccountNames(name, 305)).toEqual({
      displayName: "van der Berg",
      hashtag: "Ada305",
      accountId: "van der Berg#Ada305",
    });
  });

  it("shows the only word of a name of one word as both names", () => {
    expect(googleAccountNames({ name: "Cher" }, 91)).toEqual({
      displayName: "Cher",
      hashtag: "Cher91",
      accountId: "Cher#Cher91",
    });
  });

  it("shows the first name when the last name has nothing to show", () => {
    expect(googleDisplayName({ name: "Ada", familyName: "#" })).toBe("Ada");
  });

  it("falls back to a plain name when nothing is left", () => {
    expect(googleAccountNames({ name: "" }, 1)).toEqual({
      displayName: GOOGLE_FALLBACK_NAME,
      hashtag: `${GOOGLE_FALLBACK_NAME}1`,
      accountId: `${GOOGLE_FALLBACK_NAME}#${GOOGLE_FALLBACK_NAME}1`,
    });
    expect(googleAccountNames({ name: "   ", givenName: null, familyName: null }, 1).displayName).toBe(
      GOOGLE_FALLBACK_NAME,
    );
  });

  it("keeps only what a hashtag name may hold, and falls back to the last name and then the plain name", () => {
    // An accented letter becomes a plain one; a space and a mark are dropped.
    expect(googleHashtag({ name: "José García" }, 20)).toBe("Jose20");
    expect(googleHashtag({ name: "Anne-Marie Dupont" }, 20)).toBe("Anne-Marie20");
    expect(googleHashtag({ name: "李 小龙" }, 20)).toBe("Player20");
    expect(googleHashtag({ name: "李 龙", givenName: "李", familyName: "Long" }, 20)).toBe("Long20");
    expect(googleHashtag({ name: "Ada ---" }, 20)).toBe("Ada20");
  });

  it("lets no # into a display name, so the ID still reads as two names", () => {
    const names = googleAccountNames({ name: "Ada Love#lace" }, 5);
    expect(names.displayName).toBe("Lovelace");
    expect(names.accountId).toBe("Lovelace#Ada5");
  });

  it("shortens a long first name to leave room for the number", () => {
    const long = "A".repeat(40);
    const hashtag = googleHashtag({ name: `${long} Lovelace` }, 482);
    expect(hashtag).toBe(`${"A".repeat(HASHTAG_MAX - 3)}482`);
    expect(hashtag).toHaveLength(HASHTAG_MAX);
  });

  it("shortens a long last name to what a display name may hold", () => {
    expect(googleDisplayName({ name: `${"L".repeat(80)} ` }).length).toBe(DISPLAY_NAME_MAX);
  });

  it("draws a number of three digits", () => {
    expect(randomGoogleNumber(() => 0)).toBe(GOOGLE_NUMBER_MIN);
    expect(randomGoogleNumber(() => 0.999999)).toBe(GOOGLE_NUMBER_MAX);
    expect(String(randomGoogleNumber())).toMatch(/^\d{3}$/);
  });
});

describe("the names of a Google sign-in always follow the account rules", () => {
  const names = [
    "Ada Lovelace",
    "Krenko Mob Boss",
    "  ",
    "#",
    "### ###",
    "Cher",
    "madonna",
    "李小龙",
    "Ωbac Ÿlimit",
    "Anne-Marie Dupont",
    "O'Neil O'Connell",
    "x".repeat(100),
    `${"y".repeat(100)} ${"z".repeat(100)}`,
    "ada lovelace",
    "ADA LOVELACE",
    "123 456",
    "-_- --",
  ];

  it.each(names)("keeps %j within the rules", (name) => {
    for (const number of [1, 42, 482, 999999]) {
      const account = googleAccountNames({ name }, number);
      expect(googleNamesProblem(account)).toBeUndefined();
      expect(account.accountId).toBe(`${account.displayName}#${account.hashtag}`);
    }
  });
});
