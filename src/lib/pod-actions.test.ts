import { describe, expect, it } from "vitest";

import {
  INVITE_LINK_COPIED_CARD,
  INVITE_LINK_COPIED_NOTICE,
  INVITE_LINK_LABEL,
  podActionIds,
  type PodActionCaller,
} from "./pod-actions";

const ownerWithKey: PodActionCaller = { isOwner: true, canRecord: true, holdsOwnerKey: true };
const ownerAccount: PodActionCaller = { isOwner: true, canRecord: true, holdsOwnerKey: false };
const recorder: PodActionCaller = { isOwner: false, canRecord: true, holdsOwnerKey: false };
const visitor: PodActionCaller = { isOwner: false, canRecord: false, holdsOwnerKey: false };

describe("the owner strip's actions", () => {
  it("gives the browser that holds the key all three, in the strip's order", () => {
    expect(podActionIds(ownerWithKey)).toEqual(["settings", "invite-link", "add-player"]);
  });

  it("leaves the invite link out for an owner account without the key", () => {
    expect(podActionIds(ownerAccount)).toEqual(["settings", "add-player"]);
  });

  it("gives a recorder without ownership only Add player", () => {
    expect(podActionIds(recorder)).toEqual(["add-player"]);
  });

  it("never gives settings or the link to someone who does not own the pod", () => {
    for (const caller of [recorder, { ...recorder, holdsOwnerKey: true }]) {
      expect(podActionIds(caller)).not.toContain("settings");
      expect(podActionIds(caller)).not.toContain("invite-link");
    }
  });

  it("gives a visitor who may not record no actions at all", () => {
    expect(podActionIds(visitor)).toEqual([]);
    expect(podActionIds({ ...visitor, holdsOwnerKey: true })).toEqual([]);
  });
});

describe("the invite link's wording", () => {
  it("is called the invite link", () => {
    expect(INVITE_LINK_LABEL).toBe("Invite link");
  });

  it("says a copy is done in one word on the button's card", () => {
    expect(INVITE_LINK_COPIED_CARD).toBe("Copied");
  });

  it("keeps the password warning beside the copy", () => {
    expect(INVITE_LINK_COPIED_NOTICE).toBe(
      "Link copied. It works like a password: keep it to yourself.",
    );
  });
});
