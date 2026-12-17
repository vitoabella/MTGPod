/**
 * The app's own record of an account's hashtag name and the ID it makes with
 * the display name. The display name itself belongs to the sign-in service; its
 * user table is read here and never written. The lowercased ID carries a unique
 * index, so Postgres, not a check before a write, is what keeps two accounts
 * from sharing one, even when two requests arrive at the same moment.
 */
import { inArray, sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";

import type { AccountIdentity } from "../shared/api";
import {
  accountIdFor,
  displayNameProblem,
  hashtagProblem,
  normalizeAccountId,
} from "../shared/account-name";
import type { Database } from "./db";
import { accountNames, type AccountNameRow } from "./schema";

/** A sign-in user row, as the account table keeps it. Read-only here. */
const authUsers = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** The old handle, kept from before hashtag names. It is the source of the carry-over. */
  username: text("username"),
  displayUsername: text("displayUsername"),
});

/** True when a write failed because another row already holds the unique value. */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === "object" && current !== null) {
      const code = (current as { code?: unknown }).code;
      if (code === "23505") return true;
      current = (current as { cause?: unknown }).cause;
    } else {
      break;
    }
  }
  return false;
}

/** The identity a row makes once the display name is known. */
export function identityOf(displayName: string, row: Pick<AccountNameRow, "hashtag">): AccountIdentity {
  const hashtag = row.hashtag.trim();
  return {
    displayName,
    hashtag,
    accountId: accountIdFor(displayName, hashtag),
  };
}

/** The account-name rows for these accounts, by account id. */
export async function accountNameRows(
  db: Database,
  userIds: readonly string[],
): Promise<Map<string, AccountNameRow>> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map();
  const rows = await db.select().from(accountNames).where(inArray(accountNames.userId, unique));
  return new Map(rows.map((row) => [row.userId, row]));
}

/** The account-name row for one account, or null while it has to choose its names. */
export async function accountNameRow(db: Database, userId: string): Promise<AccountNameRow | null> {
  const [row] = await db
    .select()
    .from(accountNames)
    .where(sql`${accountNames.userId} = ${userId}`)
    .limit(1);
  return row ?? null;
}

/**
 * Writes an account's hashtag name and the ID it makes with `displayName`. It
 * answers "taken" when another account already holds that ID, ignoring case.
 * The unique index does the deciding; the write is one statement, so two
 * requests racing for one ID cannot both succeed.
 */
export async function writeAccountName(
  db: Database,
  userId: string,
  displayName: string,
  hashtag: string,
  updatedAt = new Date(),
): Promise<"saved" | "taken"> {
  const problem = displayNameProblem(displayName) ?? hashtagProblem(hashtag);
  if (problem) throw new Error(problem);

  const accountIdLower = normalizeAccountId(accountIdFor(displayName, hashtag));
  try {
    await db
      .insert(accountNames)
      .values({ userId, hashtag: hashtag.trim(), accountIdLower, updatedAt })
      .onConflictDoUpdate({
        target: accountNames.userId,
        set: { hashtag: hashtag.trim(), accountIdLower, updatedAt },
      });
    return "saved";
  } catch (error) {
    if (isUniqueViolation(error)) return "taken";
    throw error;
  }
}

/** Forgets an account's names, leaving no row behind. Used to undo a failed rename. */
export async function forgetAccountName(db: Database, userId: string): Promise<void> {
  await db.delete(accountNames).where(sql`${accountNames.userId} = ${userId}`);
}

/** The account that holds this ID, ignoring case, or null. */
export async function accountIdOwner(
  db: Database,
  accountId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ userId: accountNames.userId })
    .from(accountNames)
    .where(sql`${accountNames.accountIdLower} = ${normalizeAccountId(accountId)}`)
    .limit(1);
  return row?.userId ?? null;
}

/** A sign-in user row from before hashtag names. */
export type LegacyHandleUser = {
  id: string;
  name: string;
  username: string | null;
  displayUsername: string | null;
};

export type PlannedAccountName = {
  userId: string;
  hashtag: string;
  accountIdLower: string;
};

/**
 * The row each old account's IGN would become: the display name it already has,
 * a `#`, and that handle. The typed casing of the handle is kept. Accounts whose
 * handle no longer follows the rules are left to choose again, and an ID already
 * spoken for is skipped rather than overwriting its owner.
 */
export function planLegacyCarryOver(
  users: readonly LegacyHandleUser[],
  takenIds: ReadonlySet<string> = new Set(),
): PlannedAccountName[] {
  const taken = new Set(takenIds);
  const planned: PlannedAccountName[] = [];

  for (const user of users) {
    const hashtag = (user.displayUsername?.trim() || user.username?.trim() || "").trim();
    if (!hashtag) continue;
    if (displayNameProblem(user.name) || hashtagProblem(hashtag)) continue;

    const accountIdLower = normalizeAccountId(accountIdFor(user.name, hashtag));
    if (taken.has(accountIdLower)) continue;
    taken.add(accountIdLower);
    planned.push({ userId: user.id, hashtag, accountIdLower });
  }

  return planned;
}

/**
 * Carries every old IGN over once: the account's display name becomes the first
 * half of its ID and its old IGN the second. It is idempotent, so running it
 * again (the server does it at startup) changes nothing. Rows whose account no
 * longer exists are dropped first.
 */
export async function carryOverLegacyHandles(db: Database, now = new Date()): Promise<number> {
  await db.execute(sql`delete from ${accountNames} where not exists (
    select 1 from ${authUsers} where ${authUsers.id} = ${accountNames.userId}
  )`);

  const users = await db
    .select({
      id: authUsers.id,
      name: authUsers.name,
      username: authUsers.username,
      displayUsername: authUsers.displayUsername,
    })
    .from(authUsers)
    .where(sql`${authUsers.username} is not null or ${authUsers.displayUsername} is not null`);

  const existing = await db
    .select({ accountIdLower: accountNames.accountIdLower })
    .from(accountNames);
  const planned = planLegacyCarryOver(
    users,
    new Set(existing.map((row) => row.accountIdLower)),
  );
  if (planned.length === 0) return 0;

  const inserted = await db
    .insert(accountNames)
    .values(planned.map((row) => ({ ...row, updatedAt: now })))
    .onConflictDoNothing()
    .returning({ userId: accountNames.userId });
  return inserted.length;
}
