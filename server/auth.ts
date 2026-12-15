import { Pool } from "pg";
import { betterAuth } from "better-auth";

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
});

export type Auth = typeof auth;
