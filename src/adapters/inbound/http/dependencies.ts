import { FoodItemController } from './food-item.controller.js';
import { ExpiryAlertController } from './expiry-alert.controller.js';
import { RecipeController } from './recipe.controller.js';
import { ShoppingSummaryController } from './shopping-summary.controller.js';
import { DisposalHistoryController } from './disposal-history.controller.js';
import { AuthController } from './auth.controller.js';
import { ShelfLifeController } from './shelf-life.controller.js';
import { ExportController } from './export.controller.js';
import { ShoppingListController } from './shopping-list.controller.js';
import { SettingsController } from './settings.controller.js';
import { FavoriteRecipeController } from './favorite-recipe.controller.js';
import { AuthServicePort } from '../../../core/ports/inbound/auth.port.js';
import { HealthCheckPort } from '../../../core/ports/outbound/health-check.port.js';

export interface HttpControllers {
  foodItem: FoodItemController;
  expiryAlert: ExpiryAlertController;
  recipe: RecipeController;
  shoppingSummary: ShoppingSummaryController;
  auth: AuthController;
  disposalHistory: DisposalHistoryController;
  shelfLife: ShelfLifeController;
  export: ExportController;
  shoppingList: ShoppingListController;
  settings: SettingsController;
  favoriteRecipe: FavoriteRecipeController;
}

export interface RouterDependencies {
  controllers: HttpControllers;
  authService: AuthServicePort;
}

export interface AppDependencies extends RouterDependencies {
  healthCheck: HealthCheckPort;
}
