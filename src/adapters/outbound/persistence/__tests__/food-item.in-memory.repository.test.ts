import { describe, it, expect } from 'vitest';
import { InMemoryFoodItemRepository } from '../food-item.in-memory.repository.js';
import type { FoodItem } from '../../../../core/domain/food-item.js';

const USER_ID = 'user-0000-0000-0000-0000-000000000001';

const makeItem = (): FoodItem => ({
  id: '00000000-0000-0000-0000-000000000001',
  userId: USER_ID,
  name: 'Eggs',
  quantity: 12,
  unit: 'UNITS',
  location: 'FRIDGE',
  category: 'OTHER',
  bestBefore: new Date('2026-09-01'),
  addedAt: new Date('2026-08-01'),
  updatedAt: new Date('2026-08-01'),
  version: 1,
});

describe('InMemoryFoodItemRepository (implementation specifics)', () => {
  it('does not leak mutations back into the stored item', async () => {
    const repo = new InMemoryFoodItemRepository();
    const item = makeItem();
    await repo.save(item);
    item.name = 'Mutated';
    expect((await repo.findById(item.id, USER_ID))?.name).toBe('Eggs');
  });

  it('clear() removes all stored items', async () => {
    const repo = new InMemoryFoodItemRepository();
    await repo.save(makeItem());
    repo.clear();
    expect(await repo.findAll(USER_ID)).toEqual([]);
  });

  it('does not share state across instances', async () => {
    const repo = new InMemoryFoodItemRepository();
    const other = new InMemoryFoodItemRepository();
    await repo.save(makeItem());
    expect(await other.findAll(USER_ID)).toEqual([]);
  });
});
