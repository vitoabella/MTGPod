import { describe, expect, it } from "vitest";

import { IGN_MAX, IGN_MIN, ignProblem, isIgn, normalizeIgn } from "./ign";

describe("an IGN's rules", () => {
  it("takes letters, digits, hyphens and underscores", () => {
    for (const value of ["priya", "PriyaR", "krenko-99", "goblin_sam", "abc", "A1_-b2"]) {
      expect(ignProblem(value), value).toBeUndefined();
      expect(isIgn(value), value).toBe(true);
    }
  });

  it("asks for one when the field is empty", () => {
    expect(ignProblem("")).toMatch(/Enter an IGN/);
    expect(ignProblem("   ")).toMatch(/Enter an IGN/);
  });

  it("keeps it between three and twenty characters", () => {
    expect(ignProblem("ab")).toMatch(new RegExp(`at least ${IGN_MIN}`));
    expect(ignProblem("a".repeat(IGN_MAX))).toBeUndefined();
    expect(ignProblem("a".repeat(IGN_MAX + 1))).toMatch(new RegExp(`at most ${IGN_MAX}`));
  });

  it("refuses spaces and every other mark", () => {
    expect(ignProblem("priya r")).toMatch(/no spaces/);
    expect(ignProblem("priya!")).toMatch(/letters, digits/);
    expect(ignProblem("priya.r")).toMatch(/letters, digits/);
    expect(ignProblem("priya@home")).toMatch(/letters, digits/);
    expect(ignProblem("příya")).toMatch(/letters, digits/);
  });

  it("trims the edges before judging", () => {
    expect(ignProblem("  priya  ")).toBeUndefined();
    expect(normalizeIgn("  PriyaR ")).toBe("priyar");
  });

  it("ignores case when it makes the handle the account keeps", () => {
    expect(normalizeIgn("PriyaR")).toBe(normalizeIgn("priyar"));
    expect(normalizeIgn("GOBLIN-SAM")).toBe("goblin-sam");
  });
});
