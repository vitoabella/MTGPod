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

export function createDb(url = process.env.DATABASE_URL): Db {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  const pool = new Pool({ connectionString: url });
  return {
    query: (sql: string) => pool.query(sql),
    orm: drizzle({ client: pool, schema }),
  };
}
