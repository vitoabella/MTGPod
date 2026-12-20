/**
 * Brings a database up to date as the app starts. On a host where the app
 * runs as a function that wakes for each request, such as Vercel, nobody can
 * run the migration commands by hand, so the app does what they do itself,
 * each time it wakes: it creates the sign-in service's tables where they are
 * missing, then applies the migration files the database has not seen.
 *
 * The record of applied migrations is the one drizzle-kit keeps, in the same
 * table and written the same way, so a database can move between this and
 * `bun run db:migrate` and never be migrated twice. Each migration is applied
 * on its own and recorded with it, so a migration that fails leaves nothing
 * half-done behind it.
 */
import { Pool } from "pg";

import { MIGRATIONS } from "../drizzle/migrations";

import { SIGN_IN_TABLES } from "./sign-in-tables";

const MIGRATIONS_SCHEMA = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";

export type DatabaseUpdate = {
  /** How many migrations were applied. Zero when the database was already up to date. */
  applied: number;
  /** The last migration the database has, by name, or null for a database without any. */
  latest: string | null;
};

/**
 * Creates the sign-in service's tables and applies every migration the
 * database has not seen yet. A second connection is never opened, so this
 * waits for its turn on a database another copy of the app is bringing up to
 * date only as far as the database itself makes it.
 */
export async function updateDatabase(url: string): Promise<DatabaseUpdate> {
  if (!url) throw new Error("DATABASE_URL is not set, so the database cannot be brought up to date.");
  const pool = new Pool({ connectionString: url, max: 1 });
  const record = `${MIGRATIONS_SCHEMA}.${MIGRATIONS_TABLE}`;

  try {
    for (const statement of SIGN_IN_TABLES) await pool.query(statement);

    await pool.query(`CREATE SCHEMA IF NOT EXISTS ${MIGRATIONS_SCHEMA}`);
    await pool.query(
      `CREATE TABLE IF NOT EXISTS ${record} (
        id SERIAL PRIMARY KEY,
        hash text NOT NULL,
        created_at bigint
      )`,
    );
    const seen = await pool.query<{ created_at: string | null }>(
      `SELECT created_at FROM ${record} ORDER BY created_at DESC LIMIT 1`,
    );
    // As drizzle-kit reads it: the newest migration's moment, compared with each migration's own.
    const seenThrough = Number(seen.rows[0]?.created_at ?? -1);

    let applied = 0;
    let latest: string | null = null;
    const client = await pool.connect();
    try {
      for (const migration of MIGRATIONS) {
        if (migration.createdAt <= seenThrough) {
          latest = migration.tag;
          continue;
        }
        await client.query("BEGIN");
        try {
          for (const statement of migration.statements) await client.query(statement);
          await client.query(`INSERT INTO ${record} ("hash", "created_at") VALUES ($1, $2)`, [
            migration.hash,
            migration.createdAt,
          ]);
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw new Error(`Migration ${migration.tag} could not be applied.`, { cause: error });
        }
        applied += 1;
        latest = migration.tag;
      }
    } finally {
      client.release();
    }

    return { applied, latest };
  } finally {
    await pool.end();
  }
}
