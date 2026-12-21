import { describe, expect, it, vi } from "vitest";

import {
  GOOGLE_NAME_ATTEMPTS,
  googleCredentialsFrom,
  isGoogleOAuthCallback,
  isGoogleSignInConfigured,
  makeGoogleAccountNames,
} from "./google-sign-in";

/** A stand-in for Math.random that answers the given numbers in turn, then keeps answering the last. */
function sequence(...values: number[]): () => number {
  let next = 0;
  return () => values[next++] ?? values[values.length - 1]!;
}

describe("Google credentials", () => {
  it("are present only when both the client id and the secret are set", () => {
    expect(googleCredentialsFrom({})).toBeNull();
    expect(googleCredentialsFrom({ GOOGLE_CLIENT_ID: "client-id" })).toBeNull();
    expect(googleCredentialsFrom({ GOOGLE_CLIENT_SECRET: "client-secret" })).toBeNull();
    expect(googleCredentialsFrom({ GOOGLE_CLIENT_ID: "  ", GOOGLE_CLIENT_SECRET: "client-secret" })).toBeNull();
    expect(isGoogleSignInConfigured({})).toBe(false);

    expect(googleCredentialsFrom({ GOOGLE_CLIENT_ID: " client-id ", GOOGLE_CLIENT_SECRET: " client-secret " })).toEqual({
      clientId: "client-id",
      clientSecret: "client-secret",
    });
    expect(isGoogleSignInConfigured({ GOOGLE_CLIENT_ID: "client-id", GOOGLE_CLIENT_SECRET: "client-secret" })).toBe(
      true,
    );
  });
});

describe("names for a Google account", () => {
  it("takes the last name as the display name and the first name plus a number as the hashtag name", async () => {
    const write = vi.fn(async () => "saved" as const);

    const names = await makeGoogleAccountNames({ name: "Ada Lovelace" }, write, { random: () => 0 });

    expect(names).toEqual({
      displayName: "Lovelace",
      hashtag: "Ada100",
      accountId: "Lovelace#Ada100",
    });
    expect(write).toHaveBeenCalledWith("Lovelace", "Ada100");
  });

  it("draws another number while the ID is taken", async () => {
    const asked: string[] = [];
    const write = async (_displayName: string, hashtag: string) => {
      asked.push(hashtag);
      return hashtag === "Ada991" ? ("saved" as const) : ("taken" as const);
    };

    const names = await makeGoogleAccountNames({ name: "Ada Lovelace" }, write, {
      random: sequence(0, 0.5, 0.99),
    });

    expect(names?.hashtag).toBe("Ada991");
    expect(asked).toEqual(["Ada100", "Ada550", "Ada991"]);
  });

  it("gives up with null after a bounded number of taken draws", async () => {
    const write = vi.fn(async () => "taken" as const);

    const names = await makeGoogleAccountNames({ name: "Ada Lovelace" }, write, {
      random: () => 0,
      attempts: 3,
    });

    expect(names).toBeNull();
    expect(write).toHaveBeenCalledTimes(3);

    const bounded = vi.fn(async () => "taken" as const);
    await makeGoogleAccountNames({ name: "Ada Lovelace" }, bounded, { random: () => 0 });
    expect(bounded).toHaveBeenCalledTimes(GOOGLE_NAME_ATTEMPTS);
  });
});

describe("telling a Google sign-up from an email sign-up", () => {
  it("recognizes the OAuth callback and not the email sign-up form", () => {
    expect(isGoogleOAuthCallback({ path: "/callback/:id", params: { id: "google" } })).toBe(true);
    expect(isGoogleOAuthCallback({ path: "/callback/:id" })).toBe(true);
    expect(isGoogleOAuthCallback({ path: "/sign-up/email" })).toBe(false);
    expect(isGoogleOAuthCallback({ path: "/callback/:id", params: { id: "github" } })).toBe(false);
    expect(isGoogleOAuthCallback(null)).toBe(false);
  });
});
