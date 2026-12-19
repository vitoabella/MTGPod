/**
 * Appoints and removes the site's administrators from the command line.
 *
 * The first administrator cannot be appointed on the site, because nobody is
 * there yet to appoint them, so it is done here:
 *
 *   bun run admin:grant someone@example.com
 *   bun run admin:revoke someone@example.com
 *   bun run admin:list
 *
 * The account must already exist: it is found by the email it signed up with.
 * Its row belongs to the sign-in service and is only read here; the
 * appointment itself is a row of the app's own table.
 */
import { eq, sql } from "drizzle-orm";
import { pgTable, text } from "drizzle-orm/pg-core";

import { createDb, type Database } from "./db";
import { createSiteStore } from "./site-store";

/** The sign-in service's user table, as this command reads it: never written here. */
const authUsers = pgTable("user", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
});

type Account = { id: string; email: string; name: string };

/** The account that signed up with this email, ignoring case, or null. */
async function accountByEmail(db: Database, email: string): Promise<Account | null> {
  const [row] = await db
    .select({ id: authUsers.id, email: authUsers.email, name: authUsers.name })
    .from(authUsers)
    .where(sql`lower(${authUsers.email}) = lower(${email})`)
    .limit(1);
  return row ?? null;
}

function isEmailShape(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

const USAGE = "Usage: bun run admin:grant <email>, bun run admin:revoke <email>, or bun run admin:list";

async function listAdministrators(db: Database): Promise<number> {
  const site = createSiteStore(db);
  const administrators = await site.listAdministrators();
  if (administrators.length === 0) {
    console.log("No administrator yet. Appoint one with: bun run admin:grant <email>");
    return 0;
  }
  for (const administrator of administrators) {
    const [account] = await db
      .select({ email: authUsers.email })
      .from(authUsers)
      .where(eq(authUsers.id, administrator.userId))
      .limit(1);
    const who = account?.email ?? "an account that no longer exists";
    console.log(`${who}  since ${administrator.grantedAt.toISOString()}`);
  }
  return 0;
}

async function main(): Promise<number> {
  // Bun passes whatever follows the script's name, so "--" is left out of the way.
  const [command, argument] = process.argv.slice(2).filter((arg) => arg !== "--");

  const db = createDb();
  if (!db.orm) throw new Error("The database handle is missing its Drizzle connection.");

  if (command === "list") return listAdministrators(db.orm);
  if (command !== "grant" && command !== "revoke") {
    console.log(USAGE);
    return 1;
  }

  const email = (argument ?? "").trim();
  if (!isEmailShape(email)) {
    console.log(`Name the account by the email it signed up with.\n${USAGE}`);
    return 1;
  }

  const account = await accountByEmail(db.orm, email);
  if (!account) {
    console.log(`No account signed up with ${email}. The account has to exist before it can be appointed.`);
    return 1;
  }

  const site = createSiteStore(db.orm);
  if (command === "grant") {
    await site.addAdministrator(account.id, new Date());
    console.log(`${account.email} is an administrator. They can now open /admin.`);
    return 0;
  }

  const removed = await site.removeAdministrator(account.id);
  console.log(removed ? `${account.email} is no longer an administrator.` : `${account.email} was not an administrator.`);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
