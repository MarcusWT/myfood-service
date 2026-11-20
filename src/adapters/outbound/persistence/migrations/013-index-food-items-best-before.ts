import type { Migration } from './migration-runner.js';

export const indexFoodItemsBestBeforeMigration: Migration = {
  id: 13,
  name: 'index-food-items-best-before',
  up: (db) => {
    db.exec(
      `CREATE INDEX IF NOT EXISTS idx_food_items_user_best_before
       ON food_items(user_id, best_before) WHERE disposition IS NULL`,
    );
  },
};
