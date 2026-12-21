/**
 * Google sign-in: its credentials, and the names a new account made through
 * Google receives. Both live here so they can be checked without a database or
 * a real Google account.
 */
import {
  googleAccountNames,
  googleNamesProblem,
  randomGoogleNumber,
  type GoogleAccountNames,
  type GoogleName,
} from "../shared/google-name";

/** The environment variables that connect Google sign-in; both must be set. */
export type GoogleCredentials = {
  clientId: string;
  clientSecret: string;
};

/** The environment as the app reads it. Tests pass their own object. */
export type GoogleEnvironment = Record<string, string | undefined>;

/**
 * The Google credentials when both are set, trimmed, or null when either is
 * missing or blank. Nothing else turns Google sign-in on.
 */
export function googleCredentialsFrom(env: GoogleEnvironment = process.env): GoogleCredentials | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

/** True when this server has both Google credentials, so the real sign-in is offered. */
export function isGoogleSignInConfigured(env: GoogleEnvironment = process.env): boolean {
  return googleCredentialsFrom(env) !== null;
}

/**
 * True when a user is being created by Google's OAuth callback rather than by
 * the email sign-up form. Better Auth's user-create hook sees the endpoint
 * that made the call: `/callback/:id` for a social callback, `/sign-up/email`
 * for email sign-up. Only Google is configured, but its id is checked when the
 * hook gives one.
 */
export function isGoogleOAuthCallback(
  context: { path?: string; params?: Record<string, unknown> } | null | undefined,
): boolean {
  if (context?.path !== "/callback/:id") return false;
  const providerId = context.params?.id;
  return providerId === undefined || providerId === "google";
}

/** How many numbers are drawn for an account ID before giving up. */
export const GOOGLE_NAME_ATTEMPTS = 10;

/**
 * Makes the display name, hashtag name and ID for a Google account, drawing
 * another number while the ID belongs to an account already. `write` saves the
 * names under the account's own id and answers "taken" when another account
 * holds that ID. Returns null when every attempt was taken.
 */
export async function makeGoogleAccountNames(
  name: GoogleName,
  write: (displayName: string, hashtag: string) => Promise<"saved" | "taken">,
  options: { random?: () => number; attempts?: number } = {},
): Promise<GoogleAccountNames | null> {
  const { random = Math.random, attempts = GOOGLE_NAME_ATTEMPTS } = options;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const names = googleAccountNames(name, randomGoogleNumber(random));
    const problem = googleNamesProblem(names);
    if (problem) throw new Error(`Google account names did not follow the rules: ${problem}`);
    if ((await write(names.displayName, names.hashtag)) === "saved") return names;
  }
  return null;
}
