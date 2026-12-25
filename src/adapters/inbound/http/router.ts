import { Router } from 'express';
import { createAuthMiddleware } from './middleware/auth.middleware.js';
import { createAuthRateLimiter, createLoginAccountRateLimiter, createRecipeRateLimiter } from './middleware/rate-limit.middleware.js';
import { RouterDependencies } from './dependencies.js';

export function createRouter({ controllers, authService }: RouterDependencies): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(authService);
  const authRateLimiter = createAuthRateLimiter();
  const loginAccountRateLimiter = createLoginAccountRateLimiter();
  const recipeRateLimiter = createRecipeRateLimiter();

  // Auth (public)
  router.post('/auth/register', authRateLimiter, controllers.auth.register);
  router.post('/auth/login', authRateLimiter, loginAccountRateLimiter, controllers.auth.login);
  router.get('/auth/me', requireAuth, controllers.auth.me);

  // Food Items
  router.post('/food-items', requireAuth, controllers.foodItem.addItem);
  router.get('/food-items', requireAuth, controllers.foodItem.listItems);
  // Static paths must stay above '/food-items/:id' or they get captured as ids.
  router.get('/food-items/history', requireAuth, controllers.disposalHistory.listHistory);
  router.get('/food-items/export', requireAuth, controllers.export.exportItems);
  router.get('/food-items/shelf-life', requireAuth, controllers.shelfLife.getSuggestion);
  router.get('/food-items/shelf-life/table', requireAuth, controllers.shelfLife.getTable);
  router.get('/food-items/:id', requireAuth, controllers.foodItem.getItem);
  router.patch('/food-items/:id', requireAuth, controllers.foodItem.updateItem);
  router.post('/food-items/:id/dispose', requireAuth, controllers.foodItem.disposeItem);
  router.post('/food-items/:id/consume', requireAuth, controllers.foodItem.consumeItem);
  router.post('/food-items/:id/restore', requireAuth, controllers.foodItem.restoreItem);
  router.delete('/food-items/:id', requireAuth, controllers.foodItem.removeItem);

  // Expiry Alerts
  router.get('/alerts/expiry', requireAuth, controllers.expiryAlert.getAlerts);
  router.get('/alerts/window', requireAuth, controllers.expiryAlert.getWindow);

  // User settings
  router.get('/settings', requireAuth, controllers.settings.getSettings);
  router.put('/settings', requireAuth, controllers.settings.updateSettings);

  // Favourite recipes (static '/recipes/favorites' paths must stay above any '/recipes/:x' route)
  router.get('/recipes/favorites', requireAuth, controllers.favoriteRecipe.list);
  router.put('/recipes/favorites/:recipeId', requireAuth, controllers.favoriteRecipe.add);
  router.delete('/recipes/favorites/:recipeId', requireAuth, controllers.favoriteRecipe.remove);

  // Recipe Suggestions
  router.get(
    '/recipes/suggestions',
    requireAuth,
    recipeRateLimiter,
    controllers.recipe.getSuggestions,
  );

  // Shopping Summary
  router.get('/shopping/summary', requireAuth, controllers.shoppingSummary.getSummary);

  // Stats
  router.get('/stats/waste', requireAuth, controllers.disposalHistory.getWasteStats);

  // Persisted shopping list (static paths before '/:id')
  router.get('/shopping/list', requireAuth, controllers.shoppingList.list);
  router.post('/shopping/list', requireAuth, controllers.shoppingList.create);
  router.post('/shopping/list/import', requireAuth, controllers.shoppingList.importFromSummary);
  router.post('/shopping/list/clear-checked', requireAuth, controllers.shoppingList.clearChecked);
  router.patch('/shopping/list/:id', requireAuth, controllers.shoppingList.update);
  router.delete('/shopping/list/:id', requireAuth, controllers.shoppingList.remove);

  return router;
}
