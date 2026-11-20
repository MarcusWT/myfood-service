import { z } from 'zod';
import { FoodItemServicePort } from '../../../core/ports/inbound/food-item.service.port.js';
import {
  CreateFoodItemSchema,
  UpdateFoodItemSchema,
  FoodItemFilterSchema,
  DisposeFoodItemSchema,
  ConsumeFoodItemSchema,
  FoodItemListQuerySchema,
} from '../../../core/domain/food-item.js';
import { PaginationSchema } from '../../../core/domain/pagination.js';
import { asyncHandler } from './async-handler.js';
import { getUserId } from './middleware/auth.middleware.js';

const IdParamSchema = z.string().uuid();

const STRONG_ETAG = /^"(\d+)"$/;

export const formatEtag = (version: number): string => `"${version}"`;

/** Parses `If-Match`: undefined (absent), '*' (any), or a strong `"<version>"` tag. */
function parseIfMatch(header: string | undefined): number | '*' | undefined {
  if (header === undefined) return undefined;
  const value = header.trim();
  if (value === '*') return '*';
  const match = STRONG_ETAG.exec(value);
  if (!match) {
    throw new z.ZodError([
      {
        code: 'custom',
        path: ['If-Match'],
        message: 'If-Match must be "*" or a single strong ETag such as "3"',
      },
    ]);
  }
  return Number(match[1]);
}

function matchesIfNoneMatch(header: string | undefined, etag: string): boolean {
  if (header === undefined) return false;
  return header
    .split(',')
    .map((t) => t.trim().replace(/^W\//, ''))
    .some((t) => t === '*' || t === etag);
}

export class FoodItemController {
  constructor(private readonly service: FoodItemServicePort) {}

  addItem = asyncHandler(async (req, res) => {
    const input = CreateFoodItemSchema.parse(req.body);
    const item = await this.service.addItem(getUserId(req), input);
    res.status(201).json(item);
  });

  getItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const item = await this.service.getItem(id, getUserId(req));
    const etag = formatEtag(item.version);
    res.setHeader('ETag', etag);
    if (matchesIfNoneMatch(req.get('If-None-Match'), etag)) {
      res.status(304).end();
      return;
    }
    res.json(item);
  });

  listItems = asyncHandler(async (req, res) => {
    const filter = FoodItemFilterSchema.parse(req.query);
    const pagination = PaginationSchema.parse(req.query);
    const sort = FoodItemListQuerySchema.parse(req.query);
    const result = await this.service.listItemsPaginated(getUserId(req), filter, pagination, sort);
    res.json(result);
  });

  updateItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const input = UpdateFoodItemSchema.parse(req.body);
    const ifMatch = parseIfMatch(req.get('If-Match'));
    const item = await this.service.updateItem(
      id,
      getUserId(req),
      input,
      ifMatch === '*' ? undefined : ifMatch,
    );
    res.setHeader('ETag', formatEtag(item.version));
    res.json(item);
  });

  disposeItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const { outcome } = DisposeFoodItemSchema.parse(req.body);
    const item = await this.service.disposeItem(id, getUserId(req), outcome);
    res.json(item);
  });

  consumeItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const { amount } = ConsumeFoodItemSchema.parse(req.body);
    const result = await this.service.consumeItem(id, getUserId(req), amount);
    res.json(result);
  });

  restoreItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    const item = await this.service.restoreItem(id, getUserId(req));
    res.json(item);
  });

  removeItem = asyncHandler(async (req, res) => {
    const id = IdParamSchema.parse(req.params.id);
    await this.service.removeItem(id, getUserId(req));
    res.status(204).send();
  });
}
