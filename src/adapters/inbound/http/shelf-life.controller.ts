import { z } from 'zod';
import { Request, Response } from 'express';
import { CategorySchema, LocationSchema } from '../../../core/domain/value-objects.js';
import { SHELF_LIFE_DAYS, suggestShelfLife } from '../../../core/domain/shelf-life.js';
import { asyncHandler } from './async-handler.js';

export const ShelfLifeQuerySchema = z.object({
  category: CategorySchema,
  location: LocationSchema,
});

export class ShelfLifeController {
  getSuggestion = asyncHandler(async (req, res) => {
    const { category, location } = ShelfLifeQuerySchema.parse(req.query);
    const s = suggestShelfLife(category, location);
    res.json({
      category,
      location,
      days: s ? s.days : null,
      suggestedBestBefore: s ? s.suggestedBestBefore.toISOString() : null,
      source: 'default-table',
    });
  });

  getTable = (_req: Request, res: Response): void => {
    res.json({ source: 'default-table', table: SHELF_LIFE_DAYS });
  };
}
