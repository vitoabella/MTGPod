import { describe, expect, it } from "vitest";

import { normalizeAccountId } from "./account-name";
import {
  extendedStatsVisibleFor,
  profileVisibleFor,
  publicProfileParts,
  publicProfilePartsFromPath,
  publicProfilePath,
  publicProfilePathForAccountId,
} from "./public-profile";

describe("who may open an account's public profile", () => {
  it("is everyone until the account keeps it to its pods", () => {
    expect(profileVisibleFor("everyone", null)).toBe(true);
    expect(profileVisibleFor("everyone", { isSelf: false, sharesPod: false })).toBe(true);
  });

  it("is the account itself and the accounts in one of its pods at My pods, and nobody else", () => {
    expect(profileVisibleFor("pods", { isSelf: true, sharesPod: false })).toBe(true);
    expect(profileVisibleFor("pods", { isSelf: false, sharesPod: true })).toBe(true);
    expect(profileVisibleFor("pods", { isSelf: false, sharesPod: false })).toBe(false);
    expect(profileVisibleFor("pods", null)).toBe(false);
  });
});

describe("who may see an account's extended stats", () => {
  it("is everyone until the account chooses otherwise", () => {
    expect(extendedStatsVisibleFor("everyone", null)).toBe(true);
    expect(extendedStatsVisibleFor("everyone", { isSelf: false, sharesPod: false })).toBe(true);
  });

  it("is nobody but the account itself at Only me", () => {
    expect(extendedStatsVisibleFor("private", { isSelf: true, sharesPod: false })).toBe(true);
    expect(extendedStatsVisibleFor("private", { isSelf: false, sharesPod: true })).toBe(false);
    expect(extendedStatsVisibleFor("private", { isSelf: false, sharesPod: false })).toBe(false);
    expect(extendedStatsVisibleFor("private", null)).toBe(false);
  });

  it("adds the accounts that play in one of its pods at My pods", () => {
    expect(extendedStatsVisibleFor("pods", { isSelf: true, sharesPod: false })).toBe(true);
    expect(extendedStatsVisibleFor("pods", { isSelf: false, sharesPod: true })).toBe(true);
    expect(extendedStatsVisibleFor("pods", { isSelf: false, sharesPod: false })).toBe(false);
    expect(extendedStatsVisibleFor("pods", null)).toBe(false);
  });
});

describe("a public profile's address", () => {
  it("is the display name and the hashtag name, each encoded", () => {
    expect(publicProfilePath("Vito", "the_Powerful")).toBe("/u/Vito/the_Powerful");
    expect(publicProfilePath("Vito the Powerful", "the_Powerful")).toBe(
      "/u/Vito%20the%20Powerful/the_Powerful",
    );
    expect(publicProfilePath("A/B", "the_Powerful")).toBe("/u/A%2FB/the_Powerful");
  });

  it("is built from the two halves of an account ID", () => {
    expect(publicProfilePathForAccountId("Vito#the_Powerful")).toBe("/u/Vito/the_Powerful");
    expect(publicProfileParts("Vito#the_Powerful")).toEqual({
      displayName: "Vito",
      hashtag: "the_Powerful",
    });
    expect(publicProfilePathForAccountId(null)).toBeNull();
    expect(publicProfilePathForAccountId("no-hash")).toBeNull();
    expect(publicProfilePathForAccountId("Vito#")).toBeNull();
  });

  it("reads back to the names that made it", () => {
    const path = publicProfilePath("Vito the Powerful", "the_Powerful");
    expect(publicProfilePartsFromPath(path)).toEqual({
      displayName: "Vito the Powerful",
      hashtag: "the_Powerful",
    });
    expect(publicProfilePartsFromPath("/u/A%2FB/x-y_9")).toEqual({ displayName: "A/B", hashtag: "x-y_9" });
  });

  it("means the same account whatever the casing, as an account ID does", () => {
    const typed = "Vito#the_Powerful";
    const shouted = "VITO#THE_POWERFUL";
    const path = publicProfilePathForAccountId(shouted);
    expect(path).toBe("/u/VITO/THE_POWERFUL");

    const parts = publicProfilePartsFromPath(path ?? "");
    expect(parts && normalizeAccountId(`${parts.displayName}#${parts.hashtag}`)).toBe(
      normalizeAccountId(typed),
    );
  });

  it("is not any other path", () => {
    expect(publicProfilePartsFromPath("/u/Vito")).toBeNull();
    expect(publicProfilePartsFromPath("/u/Vito/the_Powerful/extra")).toBeNull();
    expect(publicProfilePartsFromPath("/p/abc")).toBeNull();
    expect(publicProfilePartsFromPath("/u/%E0%A4%A/x")).toBeNull();
  });
});
