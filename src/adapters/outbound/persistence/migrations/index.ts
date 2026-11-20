import type { Migration } from './migration-runner.js';
import { createFoodItemsMigration } from './001-create-food-items.js';
import { addMinimumQuantityMigration } from './002-add-minimum-quantity.js';
import { addUserIdToFoodItemsMigration } from './003-add-user-id-to-food-items.js';
import { createUsersMigration } from './004-create-users.js';
import { addDispositionMigration } from './005-add-disposition.js';
import { uniqueActiveFoodItemNameMigration } from './006-unique-active-food-item-name.js';
import { createNotificationsSentMigration } from './007-create-notifications-sent.js';
import { indexDisposedHistoryMigration } from './008-index-disposed-history.js';
import { createUserSettingsMigration } from './009-create-user-settings.js';
import { createFavoriteRecipesMigration } from './011-create-favorite-recipes.js';
import { createShoppingListItemsMigration } from './010-create-shopping-list-items.js';
import { addChannelToNotificationsSentMigration } from './012-add-channel-to-notifications-sent.js';
import { indexFoodItemsBestBeforeMigration } from './013-index-food-items-best-before.js';
import { addFoodItemVersionMigration } from './015-add-food-item-version.js';

export type { Migration };
export { runMigrations } from './migration-runner.js';

/**
 * The full, ordered list of migrations for the application's SQLite
 * database. Both `SqliteFoodItemRepository` and `SqliteUserRepository` open
 * a connection to the same underlying database file and run this same full
 * list (rather than each running a distinct subset) so that a fresh
 * database always ends up with the complete, identical schema regardless
 * of which repository happens to be constructed first, and so that
 * `schema_migrations` reflects one consistent, shared history for the
 * whole database file.
 */
export const allMigrations: Migration[] = [
  createFoodItemsMigration,
  addMinimumQuantityMigration,
  addUserIdToFoodItemsMigration,
  createUsersMigration,
  addDispositionMigration,
  uniqueActiveFoodItemNameMigration,
  createNotificationsSentMigration,
  indexDisposedHistoryMigration,
  createUserSettingsMigration,
  createShoppingListItemsMigration,
  createFavoriteRecipesMigration,
  addChannelToNotificationsSentMigration,
  indexFoodItemsBestBeforeMigration,
  addFoodItemVersionMigration,
];
