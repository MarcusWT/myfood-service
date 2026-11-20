import { z } from 'zod';
import { FavoriteRecipeInputSchema } from '../../../core/domain/favorite-recipe.js';
import { FavoriteRecipeServicePort } from '../../../core/ports/inbound/favorite-recipe.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export const FavoriteRecipeParamsSchema = z.object({
  recipeId: z.coerce.number().int().positive(),
});

export class FavoriteRecipeController {
  constructor(private readonly service: FavoriteRecipeServicePort) {}

  list = asyncHandler(async (req, res) => {
    res.json(await this.service.list(getUserId(req)));
  });

  add = asyncHandler(async (req, res) => {
    const { recipeId } = FavoriteRecipeParamsSchema.parse(req.params);
    const input = FavoriteRecipeInputSchema.parse(req.body);
    res.json(await this.service.add(getUserId(req), recipeId, input));
  });

  remove = asyncHandler(async (req, res) => {
    const { recipeId } = FavoriteRecipeParamsSchema.parse(req.params);
    await this.service.remove(getUserId(req), recipeId);
    res.status(204).send();
  });
}
