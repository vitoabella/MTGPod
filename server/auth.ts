import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { username } from "better-auth/plugins";

import { IGN_MAX, IGN_MIN, isIgn } from "../shared/ign";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
}

// Keep this file at server/auth.ts and export `auth`: the Better Auth CLI
// (`bunx auth migrate`) looks for it here.
export const auth = betterAuth({
  database: new Pool({ connectionString: databaseUrl }),
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  // The browser reaches the API through the Vite proxy on a different port.
  trustedOrigins: [`http://localhost:${process.env.WEB_PORT ?? 5173}`],
  emailAndPassword: { enabled: true },
  plugins: [
    // The IGN (in-game name) is the account's handle: unique ignoring case,
    // because the plugin keeps it lowercased and checks it that way. The typed
    // casing is kept beside it in `displayUsername`, for showing the handle.
    // Its rules live in shared/ign.ts, the same helper the web app uses.
    username({
      minUsernameLength: IGN_MIN,
      maxUsernameLength: IGN_MAX,
      usernameValidator: isIgn,
      // Levels and titles are not usernames: signing in stays by email.
    }),
  ],
});

export type Auth = typeof auth;
