/**
 * The signed-in visitor comes from Better Auth; the profile lookup reads the
 * user rows Better Auth owns. Both are injected so tests never touch accounts,
 * a database or the network.
 */
import { inArray, sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";

import type { SessionUser } from "../shared/api";
import { normalizeIgn } from "../shared/ign";
import type { Database } from "./db";

export type SessionUserLookup = (headers: Headers) => Promise<SessionUser | null>;
export type UserProfiles = (ids: readonly string[]) => Promise<Map<string, SessionUser>>;
export type UserByEmail = (email: string) => Promise<SessionUser | null>;
export type UserByIgn = (ign: string) => Promise<SessionUser | null>;
export type UserIgns = (ids: readonly string[]) => Promise<Map<string, string>>;

export interface Accounts {
  /** The visitor signed in on this request, or null. */
  sessionUser: SessionUserLookup;
  /** Email and display name for account ids, for member lists. */
  profiles: UserProfiles;
  /** The account that signed up with this email, or null. */
  userByEmail: UserByEmail;
  /** The account whose IGN this is, ignoring case, or null. */
  userByIgn: UserByIgn;
  /** The IGN of each of these accounts that has one, by account id. */
  igns: UserIgns;
}

/**
 * The Better Auth user table. This file only reads it; its schema is owned by
 * Better Auth (`bunx auth migrate`). `name` is the display name. `username` is
 * the IGN as the account table keeps it, lowercased and unique, and
 * `displayUsername` is the same handle in the casing its person typed.
 */
const authUsers = pgTable("user", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  username: text("username"),
  displayUsername: text("displayUsername"),
});

const profileColumns = {
  id: authUsers.id,
  email: authUsers.email,
  name: authUsers.name,
};

/** The IGN as a person sees it: the typed casing, or the kept one when there is none. */
function ignOf(row: { username: string | null; displayUsername: string | null }): string | null {
  const display = row.displayUsername?.trim();
  if (display) return display;
  const kept = row.username?.trim();
  return kept ? kept : null;
}

/** The production accounts service: Better Auth for sessions, its user table for profiles. */
export function createAccounts(sessionUser: SessionUserLookup, db: Database): Accounts {
  return {
    sessionUser,
    async profiles(ids) {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return new Map();

      const rows = await db
        .select(profileColumns)
        .from(authUsers)
        .where(inArray(authUsers.id, unique));

      return new Map(rows.map((row) => [row.id, row]));
    },
    async userByEmail(email) {
      const [row] = await db
        .select(profileColumns)
        .from(authUsers)
        .where(sql`lower(${authUsers.email}) = lower(${email})`)
        .limit(1);
      return row ?? null;
    },
    async userByIgn(ign) {
      // The account table keeps the handle lowercased, so this lookup ignores case too.
      const [row] = await db
        .select(profileColumns)
        .from(authUsers)
        .where(sql`${authUsers.username} = ${normalizeIgn(ign)}`)
        .limit(1);
      return row ?? null;
    },
    async igns(ids) {
      const unique = [...new Set(ids)];
      if (unique.length === 0) return new Map();

      const rows = await db
        .select({
          id: authUsers.id,
          username: authUsers.username,
          displayUsername: authUsers.displayUsername,
        })
        .from(authUsers)
        .where(inArray(authUsers.id, unique));

      const found = new Map<string, string>();
      for (const row of rows) {
        const ign = ignOf(row);
        if (ign) found.set(row.id, ign);
      }
      return found;
    },
  };
}

/** For tests and for routes that run without Better Auth. */
export const anonymousAccounts: Accounts = {
  sessionUser: async () => null,
  profiles: async () => new Map(),
  userByEmail: async () => null,
  userByIgn: async () => null,
  igns: async () => new Map(),
};
