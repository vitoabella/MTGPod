import { describe, expect, it } from "vitest";

import {
  HASHTAG_MAX,
  accountIdFor,
  accountIdProblem,
  displayNameProblem,
  hashtagProblem,
  normalizeAccountId,
  splitAccountId,
  titleForAccount,
  titleForAccountId,
} from "./account-name";

describe("a hashtag name", () => {
  it("takes 1 to 20 letters, digits, hyphens and underscores", () => {
    expect(hashtagProblem("v")).toBeUndefined();
    expect(hashtagProblem("the_Powerful")).toBeUndefined();
    expect(hashtagProblem("goblin-99")).toBeUndefined();
    expect(hashtagProblem("a".repeat(HASHTAG_MAX))).toBeUndefined();
    expect(hashtagProblem("a".repeat(HASHTAG_MAX + 1))).toBe("Use at most 20 characters.");
  });

  it("refuses an empty name, spaces, a # and other marks", () => {
    expect(hashtagProblem("")).toBe("Enter a hashtag name.");
    expect(hashtagProblem("   ")).toBe("Enter a hashtag name.");
    expect(hashtagProblem("the Powerful")).toBe("A hashtag name has no spaces.");
    expect(hashtagProblem("the#Powerful")).toBe("A hashtag name has no #.");
    expect(hashtagProblem("the.Powerful")).toBe(
      "Use only letters, digits, hyphens and underscores.",
    );
  });
});

describe("a display name", () => {
  it("may repeat between accounts, but holds no #", () => {
    expect(displayNameProblem("Vito")).toBeUndefined();
    expect(displayNameProblem("Big Vito")).toBeUndefined();
    expect(displayNameProblem("")).toBe("Enter the name you want to show on your pods.");
    expect(displayNameProblem("Vito#the_Powerful")).toBe("A display name has no #.");
    expect(displayNameProblem("a".repeat(61))).toBe("Keep the name to 60 characters.");
  });
});

describe("an account ID", () => {
  it("is the display name, a # and the hashtag name, and is unique ignoring case", () => {
    expect(accountIdFor("Vito", "the_Powerful")).toBe("Vito#the_Powerful");
    expect(accountIdFor("  Vito ", " the_Powerful ")).toBe("Vito#the_Powerful");
    expect(normalizeAccountId("Vito#the_Powerful")).toBe("vito#the_powerful");
    expect(normalizeAccountId("VITO#THE_POWERFUL")).toBe(normalizeAccountId("vito#the_Powerful"));
  });

  it("splits at its last #, so a display name may hold a space", () => {
    expect(splitAccountId("Big Vito#the_Powerful")).toEqual({
      displayName: "Big Vito",
      hashtag: "the_Powerful",
    });
    expect(splitAccountId("Vito#the_Powerful#again")).toEqual({
      displayName: "Vito#the_Powerful",
      hashtag: "again",
    });
    expect(splitAccountId("#the_Powerful")).toBeNull();
    expect(splitAccountId("Vito#")).toBeNull();
    expect(splitAccountId("Vito")).toBeNull();
  });

  it("names its problems plainly", () => {
    expect(accountIdProblem("Vito#the_Powerful")).toBeUndefined();
    expect(accountIdProblem("Vito")).toBe("Enter an account ID, like Vito#the_Powerful.");
    expect(accountIdProblem("Vito#the Powerful")).toBe("A hashtag name has no spaces.");
    expect(accountIdProblem("Vito#the_Powerful!")).toBe(
      "Use only letters, digits, hyphens and underscores.",
    );
  });

  it("reads as a title, in the casing the person typed", () => {
    expect(titleForAccount("Vito", "the_Powerful")).toBe("Vito, the Powerful");
    expect(titleForAccount("Vito", "the-powerful")).toBe("Vito, the powerful");
    expect(titleForAccount("Big Vito", "Goblin_King-99")).toBe("Big Vito, Goblin King 99");
    expect(titleForAccountId("Vito#the_Powerful")).toBe("Vito, the Powerful");
    expect(titleForAccountId("not-an-id")).toBe("not-an-id");
  });
});
