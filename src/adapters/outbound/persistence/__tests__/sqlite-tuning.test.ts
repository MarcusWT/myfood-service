import { describe, it, expect, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../sqlite-connection.js';
import { SqliteFoodItemRepository, FIND_EXPIRING_BEFORE_SQL } from '../food-item.sqlite.repository.js';
import { runMigrations, allMigrations } from '../migrations/index.js';

let dir: string;
const open: { close: () => void }[] = [];

function tmpPath(): string {
  dir = mkdtempSync(join(tmpdir(), 'myfood-tuning-'));
  return join(dir, 'test.db');
}

afterEach(() => {
  while (open.length) open.pop()!.close();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe('openDatabase pragmas', () => {
  it('applies busy_timeout, WAL, synchronous NORMAL and foreign_keys ON', () => {
    const db = openDatabase(tmpPath());
    open.push(db);
    expect(db.pragma('busy_timeout', { simple: true })).toBe(5000);
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.pragma('synchronous', { simple: true })).toBe(1);
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });
});

describe('migration 013 / expiring query plan', () => {
  it('uses idx_food_items_user_best_before for findExpiringBefore', () => {
    const repo = new SqliteFoodItemRepository(join(tmpPath()));
    repo.close();
    const db = openDatabase(join(dir, 'test.db'));
    open.push(db);
    const insert = db.prepare(
      `INSERT INTO food_items (id, user_id, name, quantity, unit, location, category, best_before, added_at, updated_at)
       VALUES (?, ?, ?, 1, 'UNITS', 'FRIDGE', 'OTHER', ?, ?, ?)`,
    );
    db.transaction(() => {
      for (let i = 0; i < 500; i++) {
        const d = new Date(Date.UTC(2026, 0, 1 + (i % 300))).toISOString();
        insert.run(`id-${i}`, `user-${i % 5}`, `item-${i}`, d, d, d);
      }
    })();
    db.exec('ANALYZE');
    const plan = db
      .prepare(`EXPLAIN QUERY PLAN ${FIND_EXPIRING_BEFORE_SQL}`)
      .all('user-1', '2026-02-01T00:00:00.000Z') as { detail: string }[];
    const detail = plan.map((r) => r.detail).join('\n');
    expect(detail).toContain('idx_food_items_user_best_before');
    expect(detail).not.toMatch(/SCAN food_items(?! USING)/);
  });

  it('is idempotent and records version 13', () => {
    const db = new Database(':memory:');
    open.push(db);
    runMigrations(db, allMigrations);
    runMigrations(db, allMigrations);
    const idx = db
      .prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_food_items_user_best_before'")
      .all();
    expect(idx).toHaveLength(1);
    expect(db.prepare('SELECT COUNT(*) c FROM schema_migrations WHERE id = 13').get()).toEqual({ c: 1 });
  });
});
