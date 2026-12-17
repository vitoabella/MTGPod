import { describe, expect, it } from "vitest";

import { normalizeAccountId } from "./account-name";
import {
  publicProfileParts,
  publicProfilePartsFromPath,
  publicProfilePath,
  publicProfilePathForAccountId,
} from "./public-profile";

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
