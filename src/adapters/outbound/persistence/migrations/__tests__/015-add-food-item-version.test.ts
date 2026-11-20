import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations, allMigrations } from '../index.js';

describe('migration 015', () => {
  it('adds version defaulting to 1 for existing rows, and is idempotent', () => {
    const db = new Database(':memory:');
    runMigrations(db, allMigrations.filter((m) => m.id <= 13));
    db.prepare(
      `INSERT INTO food_items (id, user_id, name, quantity, unit, location, category, best_before, added_at, updated_at)
       VALUES ('a','u','Milk',1,'LITRES','FRIDGE','DAIRY','2026-09-01','2026-08-01','2026-08-01')`,
    ).run();
    runMigrations(db, allMigrations);
    runMigrations(db, allMigrations);
    expect(db.prepare('SELECT version FROM food_items').all()).toEqual([{ version: 1 }]);
  });
});
