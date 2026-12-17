import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzle } from "drizzle-orm/node-postgres";

import { ACCOUNT_HASHTAG_HEADER } from "../shared/api";
import { displayNameProblem, hashtagProblem } from "../shared/account-name";
import { writeAccountName } from "./account-names";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

const pool = new Pool({ connectionString: databaseUrl });
// The sign-in service owns sessions and user rows; the app's own table holds the
// hashtag name. One pool serves both, so a sign-up writes through the same
// connection the account itself is created on.
const orm = drizzle({ client: pool, schema });

// Keep this file at server/auth.ts and export `auth`: the Better Auth CLI
// (`bunx auth migrate`) looks for it here.
export const auth = betterAuth({
  database: pool,
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  // The browser reaches the API through the Vite proxy on a different port.
  trustedOrigins: [`http://localhost:${process.env.WEB_PORT ?? 5173}`],
  emailAndPassword: { enabled: true },
  databaseHooks: {
    user: {
      create: {
        /**
         * The sign-up form sends its hashtag name in a header. Recording it
         * before the user row is written lets the unique index on the ID refuse
         * a second account racing for the same ID; the account is never created.
         */
        before: async (user, context) => {
          const hashtag = context?.headers?.get(ACCOUNT_HASHTAG_HEADER)?.trim() ?? "";
          const problem = displayNameProblem(user.name) ?? hashtagProblem(hashtag);
          if (problem) {
            throw new APIError("BAD_REQUEST", {
              message: problem,
              code: "ACCOUNT_NAME_INVALID",
            });
          }

          const written = await writeAccountName(orm, user.id, user.name, hashtag);
          if (written === "taken") {
            throw new APIError("CONFLICT", {
              message: "That account ID is taken. Try another.",
              code: "ACCOUNT_ID_TAKEN",
            });
          }

          return { data: user };
        },
      },
    },
  },
});

export type Auth = typeof auth;
