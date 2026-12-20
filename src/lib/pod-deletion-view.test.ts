import { describe, expect, it } from "vitest";

import type { PodDeletion } from "@shared/pod-deletion";

import { deletionDueSentence, deletionRequestSentence, deletionRequester, formatDeletionDate } from "./pod-deletion-view";

/** A deletion asked for at local noon on 20 December 2026, due sixty days later. */
const PENDING: PodDeletion = {
  requestedAt: new Date(2026, 11, 20, 12, 0, 0).toISOString(),
  dueAt: new Date(2027, 1, 18, 12, 0, 0).toISOString(),
  deleted: false,
  requestedBy: { kind: "account", name: "Ada#the_Archivist" },
};

describe("what a pod's deletion says", () => {
  it("prints a day with its month and year, and nothing for a moment it cannot read", () => {
    expect(formatDeletionDate(PENDING.requestedAt)).toBe("20 Dec 2026");
    expect(formatDeletionDate(PENDING.dueAt)).toBe("18 Feb 2027");
    expect(formatDeletionDate("not a date")).toBe("");
  });

  it("names the owner who asked, ready to start a sentence", () => {
    expect(deletionRequester(PENDING)).toBe("Ada#the_Archivist");
    expect(deletionRequester({ ...PENDING, requestedBy: { kind: "ownerLink" } })).toBe(
      "An owner who holds the owner link",
    );
  });

  it("says who asked and when", () => {
    expect(deletionRequestSentence(PENDING)).toBe("Ada#the_Archivist asked to delete this pod on 20 Dec 2026.");
    expect(deletionRequestSentence({ ...PENDING, requestedBy: { kind: "ownerLink" } })).toBe(
      "An owner who holds the owner link asked to delete this pod on 20 Dec 2026.",
    );
  });

  it("says when the pod will be deleted while it is pending, and when it was deleted after", () => {
    expect(deletionDueSentence(PENDING)).toBe("It will be deleted on 18 Feb 2027 unless an owner cancels.");
    expect(deletionDueSentence({ ...PENDING, deleted: true })).toBe("It was deleted on 18 Feb 2027.");
  });
});
