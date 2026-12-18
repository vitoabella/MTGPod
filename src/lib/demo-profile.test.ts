import { describe, expect, it } from "vitest";

import { splitAccountId } from "@shared/account-name";
import { computePlayerOverview, recordOf } from "@shared/stats";

import { DEMO_GAMES, DEMO_PLAYERS, DEMO_POD, DEMO_TROPHY_DATA } from "@/lib/demo";
import { demoProfileIsOpen, demoPublicProfile } from "@/lib/demo-profile";

describe("the demo's public profiles", () => {
  it("show the states a profile can be kept in: open, without its pods, without its records, and closed", () => {
    const alex = demoPublicProfile("Alex", "the_Vampire");
    expect(alex && { podsShown: alex.podsShown, extendedStats: alex.extendedStats }).toEqual({
      podsShown: true,
      extendedStats: true,
    });

    // Theo keeps his record: the pod is listed without it.
    const theo = demoPublicProfile("Theo", "rhys");
    expect(theo?.extendedStats).toBe(false);
    expect(theo?.pods[0]?.record).toBeNull();

    // Priya keeps her pods from her profile.
    const priya = demoPublicProfile("Priya", "the_Archivist");
    expect(priya?.podsShown).toBe(false);
    expect(priya?.pods).toEqual([]);

    // Maya keeps her whole profile to the players in her pods, and the demo never signs anyone in.
    expect(demoProfileIsOpen("Maya", "meren")).toBe(false);
    expect(demoProfileIsOpen("maya", "MEREN")).toBe(false);
    for (const name of ["Alex", "Theo", "Priya", "Sam"]) {
      expect(demoProfileIsOpen(name, "any")).toBe(true);
    }
  });

  it("gives every claimed sample name the profile its sample ID addresses", () => {
    const claimed = DEMO_PLAYERS.filter((player) => player.claimed);
    expect(claimed.length).toBeGreaterThan(0);

    for (const player of claimed) {
      const parts = splitAccountId(player.progress?.accountId ?? "");
      if (!parts) throw new Error(`${player.name} has no account ID`);
      const profile = demoPublicProfile(parts.displayName, parts.hashtag);

      expect(profile, player.name).not.toBeNull();
      expect(profile?.identity.accountId).toBe(player.progress?.accountId);
      expect(profile?.card).toEqual(player.card);
      // A sample account that keeps its pods from the profile has none listed.
      expect(profile?.pods).toHaveLength(profile?.podsShown ? 1 : 0);
      if (profile?.podsShown) {
        expect(profile.pods[0]?.pod.slug).toBe(DEMO_POD.slug);
        expect(profile.pods[0]?.player?.id).toBe(player.id);
      }
      expect(profile?.totals).toEqual(
        recordOf(computePlayerOverview(player, DEMO_PLAYERS, DEMO_GAMES)),
      );
    }
  });

  it("matches the address ignoring case, and has none for a name nobody has claimed", () => {
    const alex = DEMO_PLAYERS.find((player) => player.name === "Alex");
    if (!alex) throw new Error("missing Alex");

    expect(demoPublicProfile("alex", "the_vampire")?.progress.level).toBe(alex.progress?.level);
    expect(demoPublicProfile("Alex", "the_Vampire")?.identity.accountId).toBe(
      alex.progress?.accountId,
    );

    const jordan = DEMO_PLAYERS.find((player) => player.name === "Jordan");
    expect(jordan?.claimed).toBe(false);
    expect(demoPublicProfile("Jordan", "anything")).toBeNull();
  });

  it("counts the trophies the sample games earned for the account", () => {
    const priya = DEMO_PLAYERS.find((player) => player.name === "Priya");
    if (!priya) throw new Error("missing Priya");
    const parts = splitAccountId(priya.progress?.accountId ?? "");
    if (!parts) throw new Error("Priya has no account ID");

    const earned = DEMO_TROPHY_DATA.response.awards.filter(
      (award) => award.owner === "player" && award.playerId === priya.id,
    ).length;
    expect(demoPublicProfile(parts.displayName, parts.hashtag)?.progress.trophies).toBe(earned);
  });
});
