import { z } from 'zod';
import { ShoppingListServicePort } from '../../../core/ports/inbound/shopping-list.service.port.js';
import {
  CreateShoppingListItemSchema,
  UpdateShoppingListItemSchema,
} from '../../../core/domain/shopping-list.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

const IdParamSchema = z.string().uuid();

export class ShoppingListController {
  constructor(private readonly service: ShoppingListServicePort) {}

  list = asyncHandler(async (req, res) => {
    res.json(await this.service.list(getUserId(req)));
  });

  create = asyncHandler(async (req, res) => {
    const input = CreateShoppingListItemSchema.parse(req.body);
    res.status(201).json(await this.service.add(getUserId(req), input));
  });

  update = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const patch = UpdateShoppingListItemSchema.parse(req.body);
    res.json(await this.service.update(getUserId(req), id, patch));
  });

  remove = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    await this.service.remove(getUserId(req), id);
    res.status(204).send();
  });

  clearChecked = asyncHandler(async (req, res) => {
    res.json(await this.service.clearChecked(getUserId(req)));
  });

  importFromSummary = asyncHandler(async (req, res) => {
    res.status(201).json(await this.service.importFromSummary(getUserId(req)));
  });
}
