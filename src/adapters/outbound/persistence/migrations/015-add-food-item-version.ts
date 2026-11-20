import type { Migration } from './migration-runner.js';

export const addFoodItemVersionMigration: Migration = {
  id: 15,
  name: 'add-food-item-version',
  up: (db) => {
    const cols = db.prepare('PRAGMA table_info(food_items)').all() as { name: string }[];
    if (cols.some((c) => c.name === 'version')) return;
    db.exec('ALTER TABLE food_items ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  },
};
