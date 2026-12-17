import { describe, expect, it } from "vitest";

import { planLegacyCarryOver } from "./account-names";

describe("carrying an old IGN over into an account ID", () => {
  it("makes the display name the first half and the old handle the second, keeping its casing", () => {
    const planned = planLegacyCarryOver([
      {
        id: "user-vito",
        name: "Vito",
        username: "the_powerful",
        displayUsername: "the_Powerful",
      },
      { id: "user-alex", name: "Alex", username: "goblin", displayUsername: null },
    ]);

    expect(planned).toEqual([
      { userId: "user-vito", hashtag: "the_Powerful", accountIdLower: "vito#the_powerful" },
      { userId: "user-alex", hashtag: "goblin", accountIdLower: "alex#goblin" },
    ]);
  });

  it("leaves an account alone when its old handle no longer follows the rules", () => {
    const planned = planLegacyCarryOver([
      { id: "user-bad", name: "Bad", username: "no spaces here", displayUsername: null },
      { id: "user-long", name: "Long", username: "a".repeat(21), displayUsername: null },
      { id: "user-none", name: "None", username: null, displayUsername: null },
    ]);

    expect(planned).toEqual([]);
  });

  it("never takes an ID another account already holds", () => {
    const planned = planLegacyCarryOver(
      [
        { id: "user-one", name: "Vito", username: "the_powerful", displayUsername: null },
        // The same ID twice: the second account is left to choose again.
        { id: "user-two", name: "vito", username: "THE_POWERFUL", displayUsername: null },
        { id: "user-taken", name: "Taken", username: "goblin", displayUsername: null },
      ],
      new Set(["taken#goblin"]),
    );

    expect(planned).toEqual([
      { userId: "user-one", hashtag: "the_powerful", accountIdLower: "vito#the_powerful" },
    ]);
  });
});
