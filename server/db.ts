import { Pool } from "pg";

/** The smallest part of a Postgres pool the app relies on. Tests pass a fake. */
export interface Db {
  query(sql: string): Promise<unknown>;
}

export function createDb(url = process.env.DATABASE_URL): Db {
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  }
  const pool = new Pool({ connectionString: url });
  return {
    query: (sql: string) => pool.query(sql),
  };
}
