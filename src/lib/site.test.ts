import { describe, expect, it } from "vitest";

import { NO_SITE_SWITCHES, siteOptionsOf } from "@shared/site";

import { offeredChoices } from "./site";
import { bodyChoices, hairChoices, randomCharacter, skinChoices } from "./player-card-parts";

const ALL = ["gold", "white", "blue", "black", "red", "green"] as const;

describe("what a picker shows", () => {
  it("shows every choice while all are offered", () => {
    expect(offeredChoices(ALL, ALL, "red")).toEqual([...ALL]);
  });

  it("leaves out a switched-off choice, and keeps the one already chosen", () => {
    const offered = ["gold", "white", "blue", "black", "green"];

    expect(offeredChoices(ALL, offered, "blue")).toEqual(offered);
    // Red is no longer offered, but it is what the pod has, so it stays in view.
    expect(offeredChoices(ALL, offered, "red")).toEqual([...offered, "red"]);
    expect(offeredChoices(ALL, offered, null)).toEqual(offered);
  });
});

describe("the choices of a player's card", () => {
  const options = siteOptionsOf({ ...NO_SITE_SWITCHES, bodies: ["slim"], hairs: ["spiky"], skins: ["pale"] });

  it("shows the offered bodies, hair styles and skins, and the one the card has", () => {
    expect(bodyChoices(options, "sturdy").map((choice) => choice.value)).toEqual(["sturdy", "broad", "short"]);
    // Slim is switched off, but it is what the card has, so it stays in view at the end.
    expect(bodyChoices(options, "slim").map((choice) => choice.value)).toEqual(["sturdy", "broad", "short", "slim"]);
    expect(hairChoices(options, "spiky").map((choice) => choice.value)).toEqual(["short", "long", "bald", "bun", "curly", "spiky"]);
    expect(skinChoices(options, "light").map((choice) => choice.value)).toHaveLength(9);
  });

  it("rolls only what is offered", () => {
    for (let roll = 0; roll < 20; roll += 1) {
      const next = randomCharacter({ body: "sturdy", hair: "short", skin: "light" }, options);
      expect(next.body).not.toBe("slim");
      expect(next.hair).not.toBe("spiky");
      expect(next.skin).not.toBe("pale");
      expect(next.body).not.toBe("sturdy");
      expect(next.hair).not.toBe("short");
      expect(next.skin).not.toBe("light");
    }
  });
});
