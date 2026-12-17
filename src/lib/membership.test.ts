import { describe, expect, it } from "vitest";

import { ApiRequestError } from "./api";
import {
  POD_ROLES,
  addMemberEmailError,
  addMemberRefusal,
  canManageMember,
  memberManageNote,
  memberRefusal,
  roleDescription,
  roleLabel,
} from "./membership";
import type { PodMember } from "@shared/api";

function member(overrides: Partial<PodMember> = {}): PodMember {
  return {
    userId: "user-1",
    email: "sam@example.com",
    name: "Sam",
    accountId: "Sam#goblin",
    role: "recorder",
    player: null,
    since: "2026-12-01T20:00:00.000Z",
    ...overrides,
  };
}

describe("roles", () => {
  it("lists every role with a label and a plain explanation", () => {
    expect(POD_ROLES).toEqual(["owner", "recorder", "member"]);
    for (const role of POD_ROLES) {
      expect(roleLabel(role)).toBeTruthy();
      expect(roleDescription(role)).toMatch(/Can /);
    }
  });

  it("calls someone without a role a visitor", () => {
    expect(roleLabel(null)).toBe("Visitor");
  });
});

describe("who a page may manage", () => {
  it("keeps your own account out of your hands", () => {
    const own = member({ userId: "me" });
    expect(canManageMember(own, "me")).toBe(false);
    expect(memberManageNote(own, "me")).toMatch(/your account/i);
    expect(canManageMember(own, "someone-else")).toBe(true);
    expect(memberManageNote(own, "someone-else")).toBeNull();
  });

  it("offers controls when the visitor is unknown", () => {
    expect(canManageMember(member(), null)).toBe(true);
  });
});

describe("refusals in plain words", () => {
  it("keeps a specific message from the API", () => {
    const error = new ApiRequestError("The pod needs at least one owner.", {
      code: "conflict",
      status: 409,
    });
    expect(memberRefusal(error)).toBe("The pod needs at least one owner.");
  });

  it("explains a bare refusal code", () => {
    expect(memberRefusal(new ApiRequestError("", { code: "not_allowed", status: 403 }))).toMatch(
      /Only an owner/,
    );
    expect(memberRefusal(new ApiRequestError("", { code: "sign_in_required", status: 401 }))).toMatch(
      /Sign in as an owner/,
    );
    expect(memberRefusal(new ApiRequestError("", { code: "owner_key_required", status: 403 }))).toMatch(
      /owner link or an owner account/,
    );
    expect(memberRefusal(new ApiRequestError("", { code: "conflict", status: 409 }))).toMatch(
      /without an owner/,
    );
  });

  it("passes anything else through the shared message helper", () => {
    expect(memberRefusal(new Error("Network gone."))).toBe("Network gone.");
    expect(memberRefusal("not an error")).toMatch(/unexpected/);
  });
});

describe("adding an account by email", () => {
  it("checks the address before sending", () => {
    expect(addMemberEmailError("")).toMatch(/Enter the email/);
    expect(addMemberEmailError("not-an-email")).toMatch(/valid email/);
    expect(addMemberEmailError("sam@example.com")).toBeUndefined();
  });

  it("says plainly when no account uses the email", () => {
    expect(addMemberRefusal(new ApiRequestError("", { code: "not_found", status: 404 }))).toMatch(
      /No account uses that email/,
    );
  });

  it("keeps the API's already-a-member message, or supplies one", () => {
    expect(
      addMemberRefusal(
        new ApiRequestError("That account is already a member of this pod.", {
          code: "conflict",
          status: 409,
        }),
      ),
    ).toBe("That account is already a member of this pod.");
    expect(addMemberRefusal(new ApiRequestError("", { code: "conflict", status: 409 }))).toMatch(
      /already a member/,
    );
  });

  it("puts an email field error beside the address", () => {
    expect(
      addMemberRefusal(
        new ApiRequestError("The request is not valid.", {
          code: "invalid",
          status: 400,
          fields: { email: "Enter the account's email." },
        }),
      ),
    ).toBe("Enter the account's email.");
  });
});
