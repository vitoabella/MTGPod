/**
 * The signed-in visitor comes from Better Auth; the profile lookup reads the
 * user rows Better Auth owns. Both are injected so tests never touch accounts,
 * a database or the network.
 */
import { inArray, sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";

import type { SessionUser } from "../shared/api";
import type { Database } from "./db";

export type SessionUserLookup = (headers: Headers) => Promise<SessionUser | null>;
export type UserProfiles = (ids: readonly string[]) => Promise<Map<string, SessionUser>>;
export type UserByEmail = (email: string) => Promise<SessionUser | null>;

export interface Accounts {
  /** The visitor signed in on this request, or null. */
  sessionUser: SessionUserLookup;
  /** Email and name for account ids, for member lists. */
  profiles: UserProfiles;
  /** The account that signed up with this email, or null. */
  userByEmail: UserByEmail;
}

/**
 * The Better Auth user table. This file only reads it; its schema is owned by
 * Better Auth (`bunx auth migrate`).
 */
const authUsers = pgTable("user", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
});

/** The production accounts service: Better Auth for sessions, its user table for profiles. */
export function createAccounts(sessionUser: SessionUserLookup, db: Database): Accounts {
  return {
    sessionUser,
    async profiles(ids) {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return new Map();

      const rows = await db
        .select({ id: authUsers.id, email: authUsers.email, name: authUsers.name })
        .from(authUsers)
        .where(inArray(authUsers.id, unique));

      return new Map(rows.map((row) => [row.id, row]));
    },
    async userByEmail(email) {
      const [row] = await db
        .select({ id: authUsers.id, email: authUsers.email, name: authUsers.name })
        .from(authUsers)
        .where(sql`lower(${authUsers.email}) = lower(${email})`)
        .limit(1);
      return row ?? null;
    },
  };
}

/** For tests and for routes that run without Better Auth. */
export const anonymousAccounts: Accounts = {
  sessionUser: async () => null,
  profiles: async () => new Map(),
  userByEmail: async () => null,
};
