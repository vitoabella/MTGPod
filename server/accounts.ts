/**
 * The signed-in visitor comes from Better Auth; the profile lookup reads the
 * user rows Better Auth owns, and the app's own table holds each account's
 * hashtag name and lowercased ID. Both are injected so tests never touch
 * accounts, a database or the network.
 */
import { inArray, sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";

import type { AccountIdentity, SessionUser } from "../shared/api";
import { accountIdFor } from "../shared/account-name";
import {
  accountIdOwner,
  accountNameRow,
  accountNameRows,
  carryOverLegacyHandles,
  forgetAccountName,
  identityOf,
  writeAccountName,
} from "./account-names";
import type { Database } from "./db";

export type SessionUserLookup = (headers: Headers) => Promise<SessionUser | null>;
export type UserProfiles = (ids: readonly string[]) => Promise<Map<string, SessionUser>>;
export type UserByEmail = (email: string) => Promise<SessionUser | null>;
export type UserByAccountId = (accountId: string) => Promise<SessionUser | null>;
export type AccountIdentities = (ids: readonly string[]) => Promise<Map<string, AccountIdentity>>;
export type AccountIdTaken = (accountId: string) => Promise<boolean>;
/** Changes the display name through the sign-in service and answers the headers it set. */
export type SetDisplayName = (
  userId: string,
  displayName: string,
  headers: Headers,
) => Promise<Headers>;

/** A change of both names: saved together, or refused together when the ID belongs to someone else. */
export type IdentityChange =
  | { ok: true; identity: AccountIdentity; headers: Headers }
  | { ok: false; taken: true };

export interface Accounts {
  /** The visitor signed in on this request, or null. */
  sessionUser: SessionUserLookup;
  /** Email and display name for account ids, for member lists. */
  profiles: UserProfiles;
  /** The account that signed up with this email, or null. */
  userByEmail: UserByEmail;
  /** The account whose ID this is, ignoring case, or null. */
  userByAccountId: UserByAccountId;
  /** The identity of each of these accounts that has chosen one, by account id. */
  identities: AccountIdentities;
  /** One account's identity, or null while it still has to choose its names. */
  identity: (userId: string) => Promise<AccountIdentity | null>;
  /** True when the ID belongs to an account, ignoring case. */
  accountIdTaken: AccountIdTaken;
  /**
   * Changes the account's display name and hashtag name together. The display
   * name is saved through the sign-in service; the hashtag name and the ID on
   * the app's own table. A taken ID changes nothing.
   */
  rename: (
    userId: string,
    displayName: string,
    hashtag: string,
    headers: Headers,
  ) => Promise<IdentityChange>;
  /**
   * Carries every old IGN into the account table once, as the second half of an
   * ID with the display name it already has. It is safe to run again.
   */
  carryOverOldHandles: () => Promise<number>;
  /** How many accounts the site has, whether or not they have a name in a pod. */
  countAccounts: () => Promise<number>;
}

/**
 * The Better Auth user table. This file only reads it; its schema is owned by
 * Better Auth (`bunx auth migrate`). `name` is the display name.
 */
const authUsers = pgTable("user", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
});

const profileColumns = {
  id: authUsers.id,
  email: authUsers.email,
  name: authUsers.name,
};

/** The production accounts service: Better Auth for sessions, its user table for profiles. */
export function createAccounts(
  sessionUser: SessionUserLookup,
  db: Database,
  setDisplayName: SetDisplayName,
): Accounts {
  async function profileFor(userId: string): Promise<SessionUser | null> {
    return (await profiles([userId])).get(userId) ?? null;
  }

  async function profiles(ids: readonly string[]): Promise<Map<string, SessionUser>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();

    const rows = await db
      .select(profileColumns)
      .from(authUsers)
      .where(inArray(authUsers.id, unique));

    return new Map(rows.map((row) => [row.id, row]));
  }

  return {
    sessionUser,
    profiles,
    async userByEmail(email) {
      const [row] = await db
        .select(profileColumns)
        .from(authUsers)
        .where(sql`lower(${authUsers.email}) = lower(${email})`)
        .limit(1);
      return row ?? null;
    },
    async userByAccountId(accountId) {
      const owner = await accountIdOwner(db, accountId);
      return owner ? profileFor(owner) : null;
    },
    async identities(ids) {
      const rows = await accountNameRows(db, ids);
      if (rows.size === 0) return new Map();

      const owners = [...rows.keys()];
      const profilesById = await profiles(owners);
      const found = new Map<string, AccountIdentity>();
      for (const userId of owners) {
        const row = rows.get(userId);
        if (!row) continue;
        found.set(userId, identityOf(profilesById.get(userId)?.name ?? "", row));
      }
      return found;
    },
    async identity(userId) {
      const [row, profile] = await Promise.all([
        accountNameRow(db, userId),
        profileFor(userId),
      ]);
      if (!row) return null;
      return identityOf(profile?.name ?? "", row);
    },
    async accountIdTaken(accountId) {
      return (await accountIdOwner(db, accountId)) !== null;
    },
    async rename(userId, displayName, hashtag, headers) {
      const before = await accountNameRow(db, userId);
      const beforeProfile = await profileFor(userId);

      const written = await writeAccountName(db, userId, displayName, hashtag);
      if (written === "taken") return { ok: false, taken: true };

      try {
        const responseHeaders = await setDisplayName(userId, displayName, headers);
        return {
          ok: true,
          identity: {
            displayName: displayName.trim(),
            hashtag: hashtag.trim(),
            accountId: accountIdFor(displayName, hashtag),
          },
          headers: responseHeaders,
        };
      } catch (error) {
        // The sign-in service refused the new display name, so the ID goes back
        // to exactly what it was: a rename changes both names or neither.
        if (before) {
          await writeAccountName(db, userId, beforeProfile?.name ?? displayName, before.hashtag);
        } else {
          await forgetAccountName(db, userId);
        }
        throw error;
      }
    },
    async carryOverOldHandles() {
      return carryOverLegacyHandles(db);
    },
    async countAccounts() {
      const [row] = await db.select({ accounts: sql<string>`count(*)` }).from(authUsers);
      return Number(row?.accounts ?? 0);
    },
  };
}

/** For tests and for routes that run without Better Auth. */
export const anonymousAccounts: Accounts = {
  sessionUser: async () => null,
  profiles: async () => new Map(),
  userByEmail: async () => null,
  userByAccountId: async () => null,
  identities: async () => new Map(),
  identity: async () => null,
  accountIdTaken: async () => false,
  rename: async () => ({ ok: false, taken: true }),
  carryOverOldHandles: async () => 0,
  countAccounts: async () => 0,
};
