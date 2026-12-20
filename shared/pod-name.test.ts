import { describe, expect, it } from "vitest";

import {
  POD_DISPLAY_NAME_MAX,
  POD_HASHTAG_MAX,
  POD_NAME_MAX,
  isPodName,
  normalizePodName,
  podNameFor,
  podNameForStorage,
  podNameFromHalves,
  podNameHalves,
  podNameHalvesProblem,
  podNamePartProblem,
  podNamePath,
  podNameProblem,
  podNameFromPath,
  splitPodName,
  typedPodNameProblem,
} from "./pod-name";

describe("a pod name", () => {
  it("is a display name, a # and a hashtag name", () => {
    expect(splitPodName("Vitos_Pod#Best")).toEqual({ displayName: "Vitos_Pod", hashtag: "Best" });
    expect(podNameFor("Vitos_Pod", "Best")).toBe("Vitos_Pod#Best");
    expect(podNameFor("  Vitos_Pod ", " Best ")).toBe("Vitos_Pod#Best");
    expect(POD_NAME_MAX).toBe(81);
  });

  it("splits at its last #, so a display name that holds one is refused as a whole", () => {
    expect(splitPodName("Vito#s#Pod")).toEqual({ displayName: "Vito#s", hashtag: "Pod" });
    expect(podNameProblem("Vito#s#Pod")).toBe(
      "Use only letters, digits, hyphens and underscores before the #.",
    );
  });

  it("is not shaped like one without a # or with an empty half", () => {
    expect(splitPodName("Vitos_Pod")).toBeNull();
    expect(splitPodName("#Best")).toBeNull();
    expect(splitPodName("Vitos_Pod#")).toBeNull();
    expect(splitPodName("  ")).toBeNull();
    expect(podNameForStorage("Vitos_Pod")).toBeNull();
  });

  it("keeps a typed space as an underscore, on either side of the #", () => {
    expect(podNameForStorage("Vitos Pod#Best")).toBe("Vitos_Pod#Best");
    expect(podNameForStorage("  Vitos   Pod #  the  Best  ")).toBe("Vitos_Pod#the_Best");
    expect(podNameForStorage("Vitos\tPod#Best\n")).toBe("Vitos_Pod#Best");
    expect(typedPodNameProblem("Vitos Pod#Best")).toBeUndefined();
  });

  it("takes letters, digits, hyphens and underscores, and nothing else", () => {
    expect(podNameProblem("A-1_b#x-Y_2")).toBeUndefined();
    expect(podNameProblem("Vito's_Pod#Best")).toBe(
      "Use only letters, digits, hyphens and underscores before the #.",
    );
    expect(podNameProblem("Vitos_Pod#the.Best")).toBe(
      "Use only letters, digits, hyphens and underscores after the #.",
    );
    expect(podNameProblem("Vitos_Pod#Best!")).toBe(
      "Use only letters, digits, hyphens and underscores after the #.",
    );
    expect(podNameProblem("Café#Pod")).toBe(
      "Use only letters, digits, hyphens and underscores before the #.",
    );
    expect(podNameProblem("Vitos_Pod#Pod; drop table pods;--")).toBe(
      "Use only letters, digits, hyphens and underscores after the #.",
    );
    expect(podNameProblem("Vitos_Pod#Be st")).toBe(
      "Use only letters, digits, hyphens and underscores after the #.",
    );
    expect(podNameProblem("Vitos_Pod#Be\tst")).toBe(
      "Use only letters, digits, hyphens and underscores after the #.",
    );
  });

  it("keeps each half to its own length", () => {
    expect(podNameProblem(`${"a".repeat(POD_DISPLAY_NAME_MAX)}#${"b".repeat(POD_HASHTAG_MAX)}`)).toBeUndefined();
    expect(podNameProblem(`${"a".repeat(POD_DISPLAY_NAME_MAX + 1)}#Best`)).toBe(
      "Keep the name before the # to 60 characters.",
    );
    expect(podNameProblem(`Vitos_Pod#${"b".repeat(POD_HASHTAG_MAX + 1)}`)).toBe(
      "Keep the name after the # to 20 characters.",
    );
  });

  it("names its own problem in plain words when it is not shaped like one", () => {
    expect(typedPodNameProblem("")).toBe("Enter the name as DisplayName#HashtagName, like Vitos_Pod#Best.");
    expect(typedPodNameProblem("Vitos Pod")).toBe("Enter the name as DisplayName#HashtagName, like Vitos_Pod#Best.");
    expect(typedPodNameProblem("Vitos_Pod#Best")).toBeUndefined();
  });

  it("is unique ignoring case", () => {
    expect(normalizePodName("Vitos_Pod#Best")).toBe("vitos_pod#best");
    expect(normalizePodName(" VITOS_POD#BEST ")).toBe(normalizePodName("vitos_pod#best"));
  });

  it("is recognized only when every rule holds", () => {
    expect(isPodName("Vitos_Pod#Best")).toBe(true);
    expect(isPodName("Vitos Pod#Best")).toBe(false);
    expect(isPodName("Vitos_Pod")).toBe(false);
    expect(isPodName(42)).toBe(false);
    expect(isPodName("")).toBe(false);
  });
});

describe("a pod name as two fields show it", () => {
  it("splits at its only #, and shows each underscore as the space it keeps", () => {
    expect(podNameHalves("True_Magic_International#TMI")).toEqual({
      name: "True Magic International",
      id: "TMI",
    });
    expect(podNameHalves("Pod#the_Best")).toEqual({ name: "Pod", id: "the Best" });
    // A name whose ID is still to be typed.
    expect(podNameHalves("Pod#")).toEqual({ name: "Pod", id: "" });
    expect(podNameHalves("")).toEqual({ name: "", id: "" });
  });

  it("joins the two fields as the name is kept, dropping any other #", () => {
    expect(podNameFromHalves(" True Magic International ", "TMI")).toBe("True_Magic_International#TMI");
    expect(podNameFromHalves("Pod", "the Best")).toBe("Pod#the_Best");
    expect(podNameFromHalves("Pod#oops", "T#M#I")).toBe("Podoops#TMI");
  });

  it("names each half's problem in that half's own words", () => {
    expect(podNamePartProblem("", "name")).toBe("Enter a pod name.");
    expect(podNamePartProblem("  ", "id")).toBe("Enter a pod ID.");
    expect(podNamePartProblem("Vito's Pod", "name")).toBe(
      "Use only letters, digits, hyphens and underscores in the pod name.",
    );
    expect(podNamePartProblem("the.Best", "id")).toBe(
      "Use only letters, digits, hyphens and underscores in the pod ID.",
    );
    expect(podNamePartProblem("a".repeat(POD_DISPLAY_NAME_MAX + 1), "name")).toBe(
      "Keep the pod name to 60 characters.",
    );
    expect(podNamePartProblem("b".repeat(POD_HASHTAG_MAX + 1), "id")).toBe("Keep the pod ID to 20 characters.");
    expect(podNamePartProblem("True Magic International", "name")).toBeUndefined();
    expect(podNamePartProblem("TMI", "id")).toBeUndefined();
  });

  it("answers for both halves at once, the name's problem first", () => {
    expect(podNameHalvesProblem("True Magic International", "TMI")).toBeUndefined();
    expect(podNameHalvesProblem("", "")).toBe("Enter a pod name.");
    expect(podNameHalvesProblem("Pod!", "?")).toBe(
      "Use only letters, digits, hyphens and underscores in the pod name.",
    );
    expect(podNameHalvesProblem("Pod", "?")).toBe(
      "Use only letters, digits, hyphens and underscores in the pod ID.",
    );
  });
});

describe("a pod's address", () => {
  it("encodes the whole name, so its # never starts a fragment", () => {
    expect(podNamePath("Vitos_Pod#Best")).toBe("/Vitos_Pod%23Best");
    expect(podNamePath("Vitos Pod#Best")).toBe("/Vitos%20Pod%23Best");
  });

  it("reads the name back from the first segment of an address", () => {
    expect(podNameFromPath("/Vitos_Pod%23Best")).toBe("Vitos_Pod#Best");
    expect(podNameFromPath("/Vitos_Pod%23Best/")).toBe("Vitos_Pod#Best");
    expect(podNameFromPath("/Vitos_Pod%23Best/players/abc/claim")).toBe("Vitos_Pod#Best");
    expect(podNameFromPath("/vitos_pod%23best")).toBe("vitos_pod#best");
  });

  it("is not read from another screen's address or a malformed one", () => {
    expect(podNameFromPath("/")).toBeNull();
    expect(podNameFromPath("/create")).toBeNull();
    expect(podNameFromPath("/me/settings")).toBeNull();
    expect(podNameFromPath("/p/Vitos_Pod%23Best")).toBeNull();
    expect(podNameFromPath("/Vitos_Pod#Best")).toBeNull();
    expect(podNameFromPath("/Vitos_Pod%23Be%zz")).toBeNull();
    expect(podNameFromPath("Vitos_Pod%23Best")).toBeNull();
  });
});
