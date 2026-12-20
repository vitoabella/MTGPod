import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

/** The Drizzle handle over the project's tables. */
export type Database = NodePgDatabase<typeof schema>;

/** The smallest part of a Postgres pool the app relies on. Tests pass a fake. */
export interface Db {
  query(sql: string): Promise<unknown>;
  /** The Drizzle handle. Absent when tests only exercise routes that need no tables. */
  orm?: Database;
}

/**
 * How long the app's connections to the database are kept. A database that
 * sleeps when nothing asks it, as a free one on a host that charges by use
 * does, closes a connection that has sat idle. Dropping idle connections
 * before that keeps a request from finding one that has already been closed.
 * `DATABASE_POOL_MAX` and `DATABASE_IDLE_MS` override the two numbers.
 */
export function poolSettings(): { max: number; idleTimeoutMillis: number } {
  return {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: Number(process.env.DATABASE_IDLE_MS ?? 30_000),
  };
}

export function createDb(url = process.env.DATABASE_URL): Db {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  const pool = new Pool({ connectionString: url, ...poolSettings() });
  return {
    query: (sql: string) => pool.query(sql),
    orm: drizzle({ client: pool, schema }),
  };
}
