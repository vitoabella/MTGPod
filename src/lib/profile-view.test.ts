import { describe, expect, it } from "vitest";

import { PROFILE_RECORD_ANCHOR, PROFILE_RECORD_PATH, rateLabel, recordLine } from "./profile-view";

describe("the words for a record", () => {
  it("leads View stats to the record section of My profile", () => {
    expect(PROFILE_RECORD_ANCHOR).toBe("record");
    expect(PROFILE_RECORD_PATH).toBe(`/me#${PROFILE_RECORD_ANCHOR}`);
  });
  it("reads games, wins and the win rate on one line, with the singular forms", () => {
    expect(recordLine({ games: 3, wins: 2, rate: 2 / 3 })).toBe("3 games · 2 wins · 67%");
    expect(recordLine({ games: 1, wins: 1, rate: 1 })).toBe("1 game · 1 win · 100%");
    expect(recordLine({ games: 0, wins: 0, rate: 0 })).toBe("0 games · 0 wins · 0%");
  });

  it("rounds the win rate to a whole percent", () => {
    expect(rateLabel(0.336)).toBe("34%");
    expect(rateLabel(0)).toBe("0%");
    expect(rateLabel(1)).toBe("100%");
  });
});
