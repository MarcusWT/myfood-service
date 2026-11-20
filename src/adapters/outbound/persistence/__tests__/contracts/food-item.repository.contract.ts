import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { FoodItemRepositoryPort } from "../../../../../core/ports/outbound/food-item.repository.port.js";
import { ConflictError, PreconditionFailedError } from "../../../../../core/domain/errors.js";
import type { FoodItem, FoodItemSortInput } from "../../../../../core/domain/food-item.js";

export type FoodItemRepoUnderTest = FoodItemRepositoryPort & { close?: () => void };

const FIXED_NOW = new Date("2026-10-15T12:00:00.000Z");

/**
 * Behaviour every FoodItemRepositoryPort implementation must satisfy.
 * Add a case here whenever the port gains a method or semantics change, and
 * it runs against both the SQLite and in-memory repositories.
 */
export function runFoodItemRepositoryContract(label: string, factory: () => FoodItemRepoUnderTest): void {
  describe(`FoodItemRepository contract (${label})`, () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(FIXED_NOW);
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    describe("basics", () => {
      basics(factory);
    });
    describe("names, versioning", () => {
      namesAndVersioning(factory);
    });
    describe("lists, history, consume, expiry", () => {
      listsHistoryConsume(factory);
    });
  });
}

function basics(factory: () => FoodItemRepoUnderTest): void {
  const USER_ID = "user-0000-0000-0000-0000-000000000001";
  const makeItem = (overrides?: Partial<FoodItem>): FoodItem => ({
    id: "00000000-0000-0000-0000-000000000001",
    userId: USER_ID,
    name: "Eggs",
    quantity: 12,
    unit: "UNITS",
    location: "FRIDGE",
    category: "OTHER",
    bestBefore: new Date("2026-11-01"),
    addedAt: new Date("2026-08-01"),
    updatedAt: new Date("2026-08-01"),
    version: 1,
    ...overrides,
  });
  let repo: FoodItemRepoUnderTest;
  beforeEach(() => {
    repo = factory();
  });
  afterEach(() => repo.close?.());

  describe('save / findById', () => {
    it('saves an item and finds it by id', async () => {
      const item = makeItem();
      await repo.save(item);

      const found = await repo.findById(item.id, USER_ID);
      expect(found).toEqual(item);
    });

    it('returns null for a missing id', async () => {
      const found = await repo.findById('missing-id', USER_ID);
      expect(found).toBeNull();
    });

    it('does not leak mutations back into the stored item', async () => {
      const item = makeItem();
      await repo.save(item);

      item.name = 'Mutated';

      const found = await repo.findById(item.id, USER_ID);
      expect(found?.name).toBe('Eggs');
    });
  });

  describe('findAll', () => {
    it('returns all items sorted by bestBefore ascending', async () => {
      const later = makeItem({
        id: '00000000-0000-0000-0000-000000000002',
        name: 'Milk',
        bestBefore: new Date('2026-10-01'),
      });
      const sooner = makeItem({
        id: '00000000-0000-0000-0000-000000000003',
        name: 'Yoghurt',
        bestBefore: new Date('2026-08-15'),
      });
      await repo.save(later);
      await repo.save(sooner);

      const results = await repo.findAll(USER_ID);
      expect(results.map((i) => i.id)).toEqual([sooner.id, later.id]);
    });

    it('filters by location', async () => {
      const fridgeItem = makeItem({ id: '00000000-0000-0000-0000-000000000004', location: 'FRIDGE' });
      const freezerItem = makeItem({ id: '00000000-0000-0000-0000-000000000005', location: 'FREEZER' });
      await repo.save(fridgeItem);
      await repo.save(freezerItem);

      const results = await repo.findAll(USER_ID, { location: 'FREEZER' });
      expect(results).toEqual([freezerItem]);
    });

    it('filters by category', async () => {
      const dairy = makeItem({ id: '00000000-0000-0000-0000-000000000006', name: 'Cheese', category: 'DAIRY' });
      const meat = makeItem({ id: '00000000-0000-0000-0000-000000000007', name: 'Beef', category: 'MEAT' });
      await repo.save(dairy);
      await repo.save(meat);

      const results = await repo.findAll(USER_ID, { category: 'MEAT' });
      expect(results).toEqual([meat]);
    });

    it('filters by name with a case-insensitive partial match', async () => {
      const eggs = makeItem({ id: '00000000-0000-0000-0000-000000000008', name: 'Free Range Eggs' });
      const milk = makeItem({ id: '00000000-0000-0000-0000-000000000009', name: 'Oat Milk' });
      await repo.save(eggs);
      await repo.save(milk);

      const results = await repo.findAll(USER_ID, { name: 'egg' });
      expect(results).toEqual([eggs]);
    });
  });

  describe('findAllPaginated', () => {
    it('returns a page of results sorted by bestBefore ascending', async () => {
      for (let i = 0; i < 5; i += 1) {
        await repo.save(
          makeItem({
            id: `00000000-0000-0000-0000-0000000001${i}`,
            name: `Item ${i}`,
            bestBefore: new Date(`2026-08-${10 + i}`),
          }),
        );
      }

      const result = await repo.findAllPaginated(USER_ID, {}, { page: 1, limit: 2 });

      expect(result.total).toBe(5);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(2);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].name).toBe('Item 0');
      expect(result.data[1].name).toBe('Item 1');
    });

    it('returns the correct slice for later pages', async () => {
      for (let i = 0; i < 5; i += 1) {
        await repo.save(
          makeItem({
            id: `00000000-0000-0000-0000-0000000002${i}`,
            name: `Item ${i}`,
            bestBefore: new Date(`2026-08-${10 + i}`),
          }),
        );
      }

      const result = await repo.findAllPaginated(USER_ID, {}, { page: 3, limit: 2 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].name).toBe('Item 4');
    });

    it('applies filters before paginating, reporting the filtered total', async () => {
      await repo.save(makeItem({ id: '00000000-0000-0000-0000-000000000030', name: 'A', location: 'FRIDGE' }));
      await repo.save(makeItem({ id: '00000000-0000-0000-0000-000000000031', name: 'B', location: 'FREEZER' }));
      await repo.save(makeItem({ id: '00000000-0000-0000-0000-000000000032', name: 'C', location: 'FREEZER' }));

      const result = await repo.findAllPaginated(USER_ID, { location: 'FREEZER' }, { page: 1, limit: 1 });

      expect(result.total).toBe(2);
      expect(result.data).toHaveLength(1);
    });

    it('returns an empty data array when the page is beyond the available results', async () => {
      await repo.save(makeItem());

      const result = await repo.findAllPaginated(USER_ID, {}, { page: 5, limit: 10 });

      expect(result.data).toEqual([]);
      expect(result.total).toBe(1);
    });
  });

  describe('findByNameAndLocation', () => {
    it('finds a case-insensitive match in the same location', async () => {
      const item = makeItem({ name: 'Eggs', location: 'FRIDGE' });
      await repo.save(item);

      const found = await repo.findByNameAndLocation(USER_ID, 'eggs', 'FRIDGE');
      expect(found?.id).toBe(item.id);
    });

    it('returns null when the name matches but the location differs', async () => {
      await repo.save(makeItem({ name: 'Eggs', location: 'FRIDGE' }));

      const found = await repo.findByNameAndLocation(USER_ID, 'Eggs', 'PANTRY');
      expect(found).toBeNull();
    });

    it('excludes the given id', async () => {
      const item = makeItem({ name: 'Eggs', location: 'FRIDGE' });
      await repo.save(item);

      const found = await repo.findByNameAndLocation(USER_ID, 'Eggs', 'FRIDGE', item.id);
      expect(found).toBeNull();
    });
  });

  describe('update', () => {
    it('merges the input into the existing item and bumps updatedAt', async () => {
      const item = makeItem();
      await repo.save(item);

      const updated = await repo.update(item.id, USER_ID, { quantity: 6 });

      expect(updated).not.toBeNull();
      expect(updated?.quantity).toBe(6);
      expect(updated?.name).toBe(item.name);
      expect(updated?.updatedAt.getTime()).toBeGreaterThan(item.updatedAt.getTime());
    });

    it('returns null when the item does not exist', async () => {
      const updated = await repo.update('missing-id', USER_ID, { quantity: 6 });
      expect(updated).toBeNull();
    });

    it('round-trips minimumQuantity through save and update', async () => {
      const item = makeItem({ minimumQuantity: 6 });
      await repo.save(item);

      const found = await repo.findById(item.id, USER_ID);
      expect(found?.minimumQuantity).toBe(6);

      const updated = await repo.update(item.id, USER_ID, { minimumQuantity: 2 });
      expect(updated?.minimumQuantity).toBe(2);
    });
  });

  describe('update semantics (null clears, undefined keeps)', () => {
    it('clears notes and minimumQuantity with null', async () => {
      const item = makeItem({ notes: 'n', minimumQuantity: 3 });
      await repo.save(item);
      const updated = await repo.update(item.id, USER_ID, { notes: null, minimumQuantity: null });
      expect(updated?.notes).toBeUndefined();
      expect(updated?.minimumQuantity).toBeUndefined();
      const found = await repo.findById(item.id, USER_ID);
      expect(found?.notes).toBeUndefined();
      expect(found?.minimumQuantity).toBeUndefined();
    });

    it('leaves omitted fields unchanged and does not clobber on partial update', async () => {
      const item = makeItem({ notes: 'n', minimumQuantity: 3 });
      await repo.save(item);
      const updated = await repo.update(item.id, USER_ID, { quantity: 7, notes: undefined });
      expect(updated).toMatchObject({ quantity: 7, notes: 'n', minimumQuantity: 3, name: item.name, unit: item.unit });
      expect(updated!.updatedAt.getTime()).toBeGreaterThan(item.updatedAt.getTime());
    });

    it('returns null for another user or a disposed item', async () => {
      const item = makeItem();
      await repo.save(item);
      expect(await repo.update(item.id, 'someone-else', { quantity: 2 })).toBeNull();
      await repo.dispose(item.id, USER_ID, 'CONSUMED');
      expect(await repo.update(item.id, USER_ID, { quantity: 2 })).toBeNull();
    });
  });

  describe('delete', () => {
    it('removes an existing item and returns true', async () => {
      const item = makeItem();
      await repo.save(item);

      await expect(repo.delete(item.id, USER_ID)).resolves.toBe(true);
      await expect(repo.findById(item.id, USER_ID)).resolves.toBeNull();
    });

    it('returns false when the item does not exist', async () => {
      await expect(repo.delete('missing-id', USER_ID)).resolves.toBe(false);
    });
  });

  describe("delete / clear semantics", () => {
    it("delete removes active and disposed items", async () => {
      const a = makeItem();
      const b = makeItem({ id: "00000000-0000-0000-0000-000000000002", name: "Milk" });
      await repo.save(a);
      await repo.save(b);
      await repo.dispose(b.id, USER_ID, "DISCARDED");
      expect(await repo.delete(b.id, USER_ID)).toBe(true);
      expect(await repo.findDisposedById(b.id, USER_ID)).toBeNull();
    });
  });
}

function namesAndVersioning(factory: () => FoodItemRepoUnderTest): void {
  const USER = "user-1";
  const names = ["100% Juice", "snake_case", "Apple", "back\\slash", "Banana"];
  const make = (name: string, i: number): FoodItem => ({
    id: `00000000-0000-4000-8000-00000000000${i}`,
    userId: USER,
    name,
    quantity: 1,
    unit: "UNITS",
    location: "FRIDGE",
    category: "OTHER",
    bestBefore: new Date("2026-11-01"),
    addedAt: new Date("2026-08-01"),
    updatedAt: new Date("2026-08-01"),
    version: 1,
  });
  let repo: FoodItemRepoUnderTest;
  beforeEach(async () => {
    repo = factory();
    for (const [i, n] of names.entries()) await repo.save(make(n, i + 1));
  });
  afterEach(() => repo.close?.());


  it.each([
    ['%', ['100% Juice']],
    ['_', ['snake_case']],
    ['\\', ['back\\slash']],
    ['a_e', []],
    ['APPLE', ['Apple']],
    ['apple', ['Apple']],
    ['pp', ['Apple']],
  ])('name filter %j', async (needle, expected) => {
    const res = await repo.findAllPaginated(USER, { name: needle }, { page: 1, limit: 20 });
    expect(res.data.map((i) => i.name)).toEqual(expected);
    expect(res.total).toBe(expected.length);
    expect(res.data).toHaveLength(expected.length);
  });

  it('findByNameAndLocation is case-insensitive', async () => {
    const found = await repo.findByNameAndLocation(USER, 'aPPLE', 'FRIDGE');
    expect(found?.name).toBe('Apple');
    expect(await repo.findByNameAndLocation(USER, 'apple', 'FREEZER')).toBeNull();
  });

  describe('versioning', () => {
    const ID = '00000000-0000-4000-8000-000000000005';

    it('starts at version 1 and increments on update, consume, dispose and restore', async () => {
      expect((await repo.findById(ID, USER))?.version).toBe(1);
      expect((await repo.update(ID, USER, { notes: 'a' }))?.version).toBe(2);
      expect((await repo.consume(ID, USER, 0.25))?.version).toBe(3);
      expect((await repo.dispose(ID, USER, 'DISCARDED'))?.version).toBe(4);
      expect((await repo.restore(ID, USER))?.version).toBe(5);
    });

    it('update applies when expectedVersion matches', async () => {
      const updated = await repo.update(ID, USER, { notes: 'x' }, 1);
      expect(updated?.version).toBe(2);
      expect(updated?.notes).toBe('x');
    });

    it('update throws PreconditionFailedError on mismatch and leaves the item unchanged', async () => {
      await repo.update(ID, USER, { notes: 'first' });
      await expect(repo.update(ID, USER, { notes: 'second' }, 1)).rejects.toBeInstanceOf(
        PreconditionFailedError,
      );
      const item = await repo.findById(ID, USER);
      expect(item?.notes).toBe('first');
      expect(item?.version).toBe(2);
    });

    it('returns null (not a mismatch) for missing, foreign or disposed items', async () => {
      expect(await repo.update('00000000-0000-4000-8000-0000000000ff', USER, {}, 1)).toBeNull();
      expect(await repo.update(ID, 'someone-else', {}, 1)).toBeNull();
      await repo.dispose(ID, USER, 'CONSUMED');
      expect(await repo.update(ID, USER, {}, 2)).toBeNull();
    });
  });
}

function listsHistoryConsume(factory: () => FoodItemRepoUnderTest): void {
const USER = '00000000-0000-4000-8000-0000000000aa';
const OTHER = '00000000-0000-4000-8000-0000000000bb';
let counter = 0;

const make = (overrides: Partial<FoodItem> = {}): FoodItem => {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    userId: USER,
    name: `Item ${counter}`,
    quantity: 1,
    unit: 'UNITS',
    location: 'FRIDGE',
    category: 'OTHER',
    bestBefore: new Date('2026-09-01T00:00:00.000Z'),
    addedAt: new Date('2026-08-01T00:00:00.000Z'),
    updatedAt: new Date('2026-08-01T00:00:00.000Z'),
    version: 1,
    ...overrides,
  };
};

const P = { page: 1, limit: 50 };

  let repo: FoodItemRepoUnderTest;

  beforeEach(() => {
    counter = 0;
    repo = factory();
  });
  afterEach(() => repo.close?.());

  describe('sorting', () => {
    beforeEach(async () => {
      await repo.save(make({ name: 'banana', quantity: 3, bestBefore: new Date('2026-09-03'), addedAt: new Date('2026-08-03') }));
      await repo.save(make({ name: 'Apple', quantity: 1, bestBefore: new Date('2026-09-01'), addedAt: new Date('2026-08-02') }));
      await repo.save(make({ name: 'cherry', quantity: 2, bestBefore: new Date('2026-09-02'), addedAt: new Date('2026-08-01') }));
      await repo.save(make({ name: 'Date', quantity: 2, bestBefore: new Date('2026-09-02'), addedAt: new Date('2026-08-04') }));
    });

    it.each([
      [{ sort: 'bestBefore', order: 'asc' }, ['Apple', 'cherry', 'Date', 'banana']],
      [{ sort: 'bestBefore', order: 'desc' }, ['banana', 'cherry', 'Date', 'Apple']],
      [{ sort: 'name', order: 'asc' }, ['Apple', 'banana', 'cherry', 'Date']],
      [{ sort: 'name', order: 'desc' }, ['Date', 'cherry', 'banana', 'Apple']],
      [{ sort: 'addedAt', order: 'asc' }, ['cherry', 'Apple', 'banana', 'Date']],
      [{ sort: 'addedAt', order: 'desc' }, ['Date', 'banana', 'Apple', 'cherry']],
      [{ sort: 'quantity', order: 'asc' }, ['Apple', 'cherry', 'Date', 'banana']],
      [{ sort: 'quantity', order: 'desc' }, ['banana', 'cherry', 'Date', 'Apple']],
    ] as Array<[FoodItemSortInput, string[]]>)('sorts by %j', async (sort, expected) => {
      const res = await repo.findAllPaginated(USER, {}, P, sort);
      expect(res.data.map((i) => i.name)).toEqual(expected);
      const all = await repo.findAll(USER, {}, sort);
      expect(all.map((i) => i.name)).toEqual(expected);
    });

    it('defaults to bestBefore asc', async () => {
      const res = await repo.findAllPaginated(USER, {}, P);
      expect(res.data.map((i) => i.name)).toEqual(['Apple', 'cherry', 'Date', 'banana']);
    });

    it('paginates stably with id tiebreaker', async () => {
      const sort: FoodItemSortInput = { sort: 'quantity', order: 'asc' };
      const p1 = await repo.findAllPaginated(USER, {}, { page: 1, limit: 2 }, sort);
      const p2 = await repo.findAllPaginated(USER, {}, { page: 2, limit: 2 }, sort);
      expect([...p1.data, ...p2.data].map((i) => i.name)).toEqual(['Apple', 'cherry', 'Date', 'banana']);
    });
  });

  describe('filters', () => {
    it('lowStock true/false incl. no minimum and equality boundary', async () => {
      await repo.save(make({ name: 'low', quantity: 1, minimumQuantity: 2 }));
      await repo.save(make({ name: 'equal', quantity: 2, minimumQuantity: 2 }));
      await repo.save(make({ name: 'none', quantity: 1 }));
      await repo.save(make({ name: 'zero-min', quantity: 1, minimumQuantity: 0 }));
      const t = await repo.findAllPaginated(USER, { lowStock: true }, P, { sort: 'name', order: 'asc' });
      expect(t.data.map((i) => i.name)).toEqual(['low']);
      const f = await repo.findAllPaginated(USER, { lowStock: false }, P, { sort: 'name', order: 'asc' });
      expect(f.data.map((i) => i.name)).toEqual(['equal', 'none', 'zero-min']);
    });

    it('expiringBefore is inclusive and includes expired', async () => {
      await repo.save(make({ name: 'past', bestBefore: new Date('2020-01-01') }));
      await repo.save(make({ name: 'edge', bestBefore: new Date('2026-09-10T00:00:00.000Z') }));
      await repo.save(make({ name: 'after', bestBefore: new Date('2026-09-10T00:00:00.001Z') }));
      const res = await repo.findAllPaginated(USER, { expiringBefore: new Date('2026-09-10T00:00:00.000Z') }, P);
      expect(res.data.map((i) => i.name)).toEqual(['past', 'edge']);
    });

    it('status relative to a fixed now', async () => {
      const now = new Date('2026-10-01T00:00:00.000Z');
      await repo.save(make({ name: 'expired', bestBefore: new Date('2026-09-30T23:59:59.999Z') }));
      await repo.save(make({ name: 'at-now', bestBefore: new Date('2026-10-01T00:00:00.000Z') }));
      await repo.save(make({ name: 'at-limit', bestBefore: new Date('2026-10-04T00:00:00.000Z') }));
      await repo.save(make({ name: 'fresh', bestBefore: new Date('2026-10-04T00:00:00.001Z') }));
      const run = async (status: 'expired' | 'expiring' | 'fresh') =>
        (await repo.findAllPaginated(USER, { status, now, expiringWithinDays: 3 }, P)).data.map((i) => i.name);
      expect(await run('expired')).toEqual(['expired']);
      expect(await run('expiring')).toEqual(['at-now', 'at-limit']);
      expect(await run('fresh')).toEqual(['fresh']);
    });

    it('combines filters', async () => {
      await repo.save(make({ name: 'a', location: 'FRIDGE', quantity: 1, minimumQuantity: 5 }));
      await repo.save(make({ name: 'b', location: 'PANTRY', quantity: 1, minimumQuantity: 5 }));
      await repo.save(make({ name: 'c', location: 'FRIDGE', quantity: 9, minimumQuantity: 5 }));
      const res = await repo.findAllPaginated(USER, { location: 'FRIDGE', lowStock: true }, P);
      expect(res.data.map((i) => i.name)).toEqual(['a']);
    });

    it.each([
      [0, 20, 0],
      [1, 20, 1],
      [4, 2, 2],
      [5, 2, 3],
    ])('totalPages for %i items, limit %i -> %i', async (n, limit, pages) => {
      for (let i = 0; i < n; i++) await repo.save(make());
      const res = await repo.findAllPaginated(USER, {}, { page: 1, limit });
      expect(res.total).toBe(n);
      expect(res.totalPages).toBe(pages);
    });

    it('excludes disposed items and other users', async () => {
      const a = await repo.save(make({ name: 'a' }));
      await repo.save(make({ name: 'b', userId: OTHER }));
      await repo.dispose(a.id, USER, 'CONSUMED');
      const res = await repo.findAllPaginated(USER, {}, P);
      expect(res.total).toBe(0);
    });
  });

  describe('consume', () => {
    it('decrements active items and bumps updatedAt', async () => {
      const item = await repo.save(make({ quantity: 5, minimumQuantity: 2, notes: 'n' }));
      const res = await repo.consume(item.id, USER, 2);
      expect(res?.quantity).toBe(3);
      expect(res?.disposition).toBeUndefined();
      expect(res?.minimumQuantity).toBe(2);
      expect(res?.notes).toBe('n');
      expect(res!.updatedAt.getTime()).toBeGreaterThan(item.updatedAt.getTime());
      expect((await repo.findById(item.id, USER))?.quantity).toBe(3);
    });

    it.each([5, 9])('amount %i >= quantity 5 disposes as CONSUMED', async (amount) => {
      const item = await repo.save(make({ quantity: 5 }));
      const res = await repo.consume(item.id, USER, amount);
      expect(res?.disposition).toBe('CONSUMED');
      expect(res?.disposedAt).toBeInstanceOf(Date);
      expect(res?.quantity).toBe(5);
      expect(await repo.findById(item.id, USER)).toBeNull();
    });

    it('returns null for other user, unknown, already disposed', async () => {
      const item = await repo.save(make({ quantity: 5 }));
      expect(await repo.consume(item.id, OTHER, 1)).toBeNull();
      expect(await repo.consume('00000000-0000-4000-8000-ffffffffffff', USER, 1)).toBeNull();
      await repo.dispose(item.id, USER, 'DISCARDED');
      expect(await repo.consume(item.id, USER, 1)).toBeNull();
    });

    it('rounds float noise', async () => {
      const item = await repo.save(make({ quantity: 0.3 }));
      expect((await repo.consume(item.id, USER, 0.1))?.quantity).toBe(0.2);
    });

    it('disposes when the rounded remainder is <= 0', async () => {
      const item = await repo.save(make({ quantity: 1.0000004 }));
      const res = await repo.consume(item.id, USER, 1);
      expect(res?.disposition).toBe('CONSUMED');
      expect(await repo.findById(item.id, USER)).toBeNull();
    });

    it('status boundaries are exact 24h multiples across a DST change', async () => {
      const now = new Date('2026-03-28T12:00:00.000Z');
      const edge = new Date(now.getTime() + 3 * 86_400_000);
      await repo.save(make({ name: 'edge', bestBefore: edge }));
      await repo.save(make({ name: 'past', bestBefore: new Date(edge.getTime() + 1) }));
      const run = async (status: 'expiring' | 'fresh') =>
        (await repo.findAllPaginated(USER, { status, now, expiringWithinDays: 3 }, P)).data.map((i) => i.name);
      expect(await run('expiring')).toEqual(['edge']);
      expect(await run('fresh')).toEqual(['past']);
    });

    it('concurrent consumes never go negative', async () => {
      const item = await repo.save(make({ quantity: 2 }));
      const results = await Promise.all([1, 2, 3].map(() => repo.consume(item.id, USER, 1)));
      expect(results.filter(Boolean)).toHaveLength(2);
      expect(await repo.findById(item.id, USER)).toBeNull();
      const disposed = await repo.findDisposedById(item.id, USER);
      expect(disposed?.disposition).toBe('CONSUMED');
      expect(disposed!.quantity).toBeGreaterThan(0);
    });
  });

  describe('disposal history', () => {
    const disposeAt = async (item: FoodItem, outcome: 'CONSUMED' | 'DISCARDED', at: string) => {
      await repo.save(item);
      await repo.dispose(item.id, item.userId, outcome);
      // Force a deterministic disposedAt by re-saving through the port-specific escape hatches.
      const sqlite = repo as unknown as { db?: import('better-sqlite3').Database };
      if (sqlite.db) {
        sqlite.db.prepare('UPDATE food_items SET disposed_at = ? WHERE id = ?').run(new Date(at).toISOString(), item.id);
      } else {
        const found = await repo.findDisposedById(item.id, item.userId);
        await repo.save({ ...found!, disposedAt: new Date(at) });
      }
    };

    beforeEach(async () => {
      await disposeAt(make({ name: 'a', category: 'DAIRY' }), 'CONSUMED', '2026-08-10T00:00:00Z');
      await disposeAt(make({ name: 'b', category: 'DAIRY' }), 'DISCARDED', '2026-09-05T00:00:00Z');
      await disposeAt(make({ name: 'c', category: 'MEAT' }), 'DISCARDED', '2026-09-20T00:00:00Z');
      await disposeAt(make({ name: 'x', userId: OTHER }), 'DISCARDED', '2026-09-20T00:00:00Z');
      await repo.save(make({ name: 'active' }));
    });

    it('orders by disposedAt desc and paginates', async () => {
      const p1 = await repo.findDisposedPaginated(USER, {}, { page: 1, limit: 2 });
      expect(p1.data.map((i) => i.name)).toEqual(['c', 'b']);
      expect(p1.total).toBe(3);
      expect(p1.totalPages).toBe(2);
      const p2 = await repo.findDisposedPaginated(USER, {}, { page: 2, limit: 2 });
      expect(p2.data.map((i) => i.name)).toEqual(['a']);
    });

    it('filters by outcome and inclusive dates', async () => {
      expect((await repo.findDisposedPaginated(USER, { outcome: 'CONSUMED' }, P)).data.map((i) => i.name)).toEqual(['a']);
      const ranged = await repo.findDisposedPaginated(
        USER,
        { from: new Date('2026-09-05T00:00:00Z'), to: new Date('2026-09-20T00:00:00Z') },
        P,
      );
      expect(ranged.data.map((i) => i.name)).toEqual(['c', 'b']);
    });

    it('groups stats by category and UTC month', async () => {
      const rows = await repo.getDisposalStats(USER, {
        from: new Date('2026-08-01T00:00:00Z'),
        to: new Date('2026-09-30T00:00:00Z'),
      });
      const key = (r: { category: string; month: string }) => `${r.month}/${r.category}`;
      const sorted = [...rows].sort((x, y) => key(x).localeCompare(key(y)));
      expect(sorted).toEqual([
        { category: 'DAIRY', month: '2026-08', consumed: 1, discarded: 0 },
        { category: 'DAIRY', month: '2026-09', consumed: 0, discarded: 1 },
        { category: 'MEAT', month: '2026-09', consumed: 0, discarded: 1 },
      ]);
    });

    it('purges only disposed rows older than the cutoff (all users)', async () => {
      const count = await repo.purgeDisposedBefore(new Date('2026-09-10T00:00:00Z'));
      expect(count).toBe(2);
      expect((await repo.findDisposedPaginated(USER, {}, P)).total).toBe(1);
      expect((await repo.findAllPaginated(USER, {}, P)).total).toBe(1);
    });

    it('restore reactivates, keeps bestBefore, and is user scoped', async () => {
      const [first] = (await repo.findDisposedPaginated(USER, {}, P)).data;
      expect(await repo.restore(first.id, OTHER)).toBeNull();
      const restored = await repo.restore(first.id, USER);
      expect(restored?.disposition).toBeUndefined();
      expect(restored?.disposedAt).toBeUndefined();
      expect(restored?.bestBefore).toEqual(first.bestBefore);
      expect(await repo.findById(first.id, USER)).not.toBeNull();
      expect(await repo.restore(first.id, USER)).toBeNull();
    });

    it('restore throws ConflictError when an active duplicate exists', async () => {
      const [first] = (await repo.findDisposedPaginated(USER, {}, P)).data;
      await repo.save(make({ name: first.name.toUpperCase(), location: first.location }));
      await expect(repo.restore(first.id, USER)).rejects.toBeInstanceOf(ConflictError);
      expect(await repo.findDisposedById(first.id, USER)).not.toBeNull();
    });
  });

  describe('unique active (user, lower(name), location)', () => {
    it('rejects save of a case-variant duplicate in the same location with DUPLICATE_ITEM', async () => {
      await repo.save(make({ name: 'Milk' }));
      await expect(repo.save(make({ name: 'MILK' }))).rejects.toMatchObject({ code: 'DUPLICATE_ITEM' });
    });

    it('lowercases ASCII only: ECLAIR/eclair collide, Éclair/éclair do not', async () => {
      await repo.save(make({ name: 'ECLAIR' }));
      await expect(repo.save(make({ name: 'eclair' }))).rejects.toMatchObject({ code: 'DUPLICATE_ITEM' });
      await repo.save(make({ name: 'Éclair' }));
      await repo.save(make({ name: 'éclair' }));
    });

    it('allows the same name in another location, for another user, or after disposal', async () => {
      const a = await repo.save(make({ name: 'Milk' }));
      await repo.save(make({ name: 'Milk', location: 'FREEZER' }));
      await repo.save(make({ name: 'Milk', userId: OTHER }));
      await repo.dispose(a.id, USER, 'CONSUMED');
      await repo.save(make({ name: 'milk' }));
    });

    it('rejects update that collides, but not an update of the item itself', async () => {
      await repo.save(make({ name: 'Milk' }));
      const other = await repo.save(make({ name: 'Cream' }));
      await expect(repo.update(other.id, USER, { name: 'milk' })).rejects.toMatchObject({ code: 'DUPLICATE_ITEM' });
      const same = await repo.update(other.id, USER, { name: 'CREAM', quantity: 3 });
      expect(same?.quantity).toBe(3);
    });
  });

  describe('findExpiringBefore', () => {
    it('returns active own items with bestBefore <= cutoff (inclusive), ordered by bestBefore then id', async () => {
      const cutoff = new Date('2026-09-10T00:00:00.000Z');
      const late = await repo.save(make({ name: 'Late', bestBefore: cutoff }));
      const early = await repo.save(make({ name: 'Early', bestBefore: new Date('2026-09-01T00:00:00.000Z') }));
      await repo.save(make({ name: 'Beyond', bestBefore: new Date('2026-09-11T00:00:00.000Z') }));
      await repo.save(make({ name: 'Theirs', userId: OTHER, bestBefore: new Date('2026-09-01T00:00:00.000Z') }));
      const gone = await repo.save(make({ name: 'Gone', bestBefore: new Date('2026-09-02T00:00:00.000Z') }));
      await repo.dispose(gone.id, USER, 'CONSUMED');

      const result = await repo.findExpiringBefore(USER, cutoff);
      expect(result.map((i) => i.id)).toEqual([early.id, late.id]);
    });
  });
}
