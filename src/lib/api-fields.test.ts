import { describe, expect, it } from "vitest";

import { rootFieldPath } from "./api-fields";

describe("rootFieldPath", () => {
  it("reads a plain field name", () => {
    expect(rootFieldPath("name")).toBe("name");
    expect(rootFieldPath("playedOn")).toBe("playedOn");
  });

  it("reads the first segment of a bracket path", () => {
    expect(rootFieldPath("table[1].commanderCardId")).toBe("table");
    expect(rootFieldPath("players[0].name")).toBe("players");
    expect(rootFieldPath("flavor[2]")).toBe("flavor");
  });

  it("reads the first segment of a dotted path", () => {
    expect(rootFieldPath("table.0.playerId")).toBe("table");
    expect(rootFieldPath("players.1.name")).toBe("players");
  });

  it("returns a strange path unchanged", () => {
    expect(rootFieldPath("")).toBe("");
    expect(rootFieldPath("[]")).toBe("[]");
  });
});
