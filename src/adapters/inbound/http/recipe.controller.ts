import { z } from 'zod';
import { RecipeServicePort } from '../../../core/ports/inbound/recipe.service.port.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

export const RecipeQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(20).optional(),
});

export class RecipeController {
  constructor(private readonly service: RecipeServicePort) {}

  getSuggestions = asyncHandler(async (req, res) => {
    const { limit } = RecipeQuerySchema.parse(req.query);
    const recipes = await this.service.getSuggestions(getUserId(req), limit);
    res.json(recipes);
  });
}
