import { describe, expect, it } from "vitest";

import { MIGRATIONS } from "./migrations";
import { readMigrations, renderMigrations } from "./export-migrations";

describe("the exported migrations", () => {
  it("match the migration files and the journal", () => {
    // A new migration that was generated but not exported fails here, so run `bun run db:export`.
    expect(renderMigrations(readMigrations())).toBe(renderMigrations(MIGRATIONS));
  });

  it("stand oldest first, each with its statements", () => {
    expect(MIGRATIONS.length).toBeGreaterThan(0);
    const order = [...MIGRATIONS].sort((first, second) => first.createdAt - second.createdAt).map((m) => m.tag);
    expect(MIGRATIONS.map((migration) => migration.tag)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
    for (const migration of MIGRATIONS) {
      expect(migration.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(migration.statements.every((statement) => statement.length > 0)).toBe(true);
    }
  });
});
