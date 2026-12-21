import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzle } from "drizzle-orm/node-postgres";
import { randomBytes } from "node:crypto";

import { ACCOUNT_HASHTAG_HEADER } from "../shared/api";
import { displayNameProblem, hashtagProblem } from "../shared/account-name";
import { GOOGLE_NAME_UNAVAILABLE } from "../shared/google-name";
import { writeAccountName } from "./account-names";
import { poolSettings } from "./db";
import {
  googleCredentialsFrom,
  isGoogleOAuthCallback,
  makeGoogleAccountNames,
} from "./google-sign-in";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

/**
 * Where the browser reaches the app. BETTER_AUTH_URL says so. On Vercel, which
 * gives every deployment an address of its own, the deployment's address is
 * used until a fixed one is set.
 */
const deploymentHost = process.env.BETTER_AUTH_URL
  ? null
  : (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL ?? null);
const baseURL = process.env.BETTER_AUTH_URL ?? (deploymentHost ? `https://${deploymentHost}` : "http://localhost:3000");

const pool = new Pool({ connectionString: databaseUrl, ...poolSettings() });
// The sign-in service owns sessions and user rows; the app's own table holds the
// hashtag name. One pool serves both, so a sign-up writes through the same
// connection the account itself is created on.
const orm = drizzle({ client: pool, schema });

/** A new account's id, where the sign-up step below needs it before the sign-in service would make one. */
function newAccountId(): string {
  return randomBytes(16).toString("hex");
}

/** The Google provider, when both credentials are in the environment; absent otherwise. */
const google = googleCredentialsFrom();
const socialProviders = google
  ? {
      google: {
        clientId: google.clientId,
        clientSecret: google.clientSecret,
      },
    }
  : undefined;

// Keep this file at server/auth.ts and export `auth`: the Better Auth CLI
// (`bunx auth migrate`) looks for it here.
export const auth = betterAuth({
  database: pool,
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  // The browser reaches the API through the Vite proxy on a different port, and on Vercel through the deployment's own address.
  trustedOrigins: [
    `http://localhost:${process.env.WEB_PORT ?? 5173}`,
    ...(deploymentHost ? [`https://${deploymentHost}`] : []),
  ],
  emailAndPassword: { enabled: true },
  ...(socialProviders ? { socialProviders } : {}),
  databaseHooks: {
    user: {
      create: {
        /**
         * The sign-up form sends its hashtag name in a header. Recording it
         * before the user row is written lets the unique index on the ID refuse
         * a second account racing for the same ID; the account is never created.
         *
         * A Google sign-up sends no header: its display name and hashtag name
         * come from shared/google-name.ts, drawing another number while an
         * account already holds the ID.
         *
         * The sign-in service gives an account its id only as it writes that
         * row, which is after this step, and the row of names needs the id. So
         * the id is made here and handed over with the names: the service then
         * writes the account under the id the names were saved with.
         */
        before: async (user, context) => {
          const id = typeof user.id === "string" && user.id.length > 0 ? user.id : newAccountId();

          if (isGoogleOAuthCallback(context)) {
            const names = await makeGoogleAccountNames({ name: user.name }, (displayName, hashtag) =>
              writeAccountName(orm, id, displayName, hashtag),
            );
            if (!names) {
              throw new APIError("CONFLICT", {
                message: "Could not find a free account ID for this Google account. Try again.",
                code: GOOGLE_NAME_UNAVAILABLE,
              });
            }
            // The user row shows the display name from the rule, not Google's full name.
            return { data: { ...user, id, name: names.displayName } };
          }

          const hashtag = context?.headers?.get(ACCOUNT_HASHTAG_HEADER)?.trim() ?? "";
          const problem = displayNameProblem(user.name) ?? hashtagProblem(hashtag);
          if (problem) {
            throw new APIError("BAD_REQUEST", {
              message: problem,
              code: "ACCOUNT_NAME_INVALID",
            });
          }

          const written = await writeAccountName(orm, id, user.name, hashtag);
          if (written === "taken") {
            throw new APIError("CONFLICT", {
              message: "That account ID is taken. Try another.",
              code: "ACCOUNT_ID_TAKEN",
            });
          }

          return { data: { ...user, id } };
        },
      },
    },
  },
});

export type Auth = typeof auth;
