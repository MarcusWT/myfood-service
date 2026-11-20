import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ShoppingSummaryService } from '../shopping-summary.service.js';
import { InMemoryFoodItemRepository } from '../../adapters/outbound/persistence/food-item.in-memory.repository.js';
import { seedFoodItem } from '../../adapters/inbound/http/__tests__/test-app.js';

const NOW = new Date('2026-10-15T12:00:00.000Z');
const DAY = 86_400_000;
const USER = '22222222-2222-2222-2222-222222222222';
const OTHER = '33333333-3333-3333-3333-333333333333';
let n = 0;
const id = () => `11111111-1111-1111-1111-${String(++n).padStart(12, '0')}`;

describe('ShoppingSummaryService', () => {
  let repo: InMemoryFoodItemRepository;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    repo = new InMemoryFoodItemRepository();
  });
  afterEach(() => vi.useRealTimers());

  const reasons = async (svc: ShoppingSummaryService) => {
    const s = await svc.getSummary(USER);
    return Object.values(s.byCategory).flat().map((i) => [i.name, i.reason]);
  };

  it('stamps generatedAt from the clock and returns an empty summary for no items', async () => {
    const s = await new ShoppingSummaryService(repo).getSummary(USER);
    expect(s.generatedAt).toEqual(NOW);
    expect(s.totalItems).toBe(0);
    expect(s.byCategory).toEqual({});
  });

  it('classifies expired, expiring-soon (default 3 days, inclusive) and low-stock items; ignores fresh ones', async () => {
    await seedFoodItem(repo, { id: id(), userId: USER, name: 'Old', bestBefore: new Date(NOW.getTime() - DAY) });
    await seedFoodItem(repo, { id: id(), userId: USER, name: 'Edge', bestBefore: new Date(NOW.getTime() + 3 * DAY) });
    await seedFoodItem(repo, { id: id(), userId: USER, name: 'Past', bestBefore: new Date(NOW.getTime() + 3 * DAY + 1000) });
    await seedFoodItem(repo, {
      id: id(), userId: USER, name: 'Low', quantity: 1, minimumQuantity: 2,
      bestBefore: new Date(NOW.getTime() + 30 * DAY),
    });
    await seedFoodItem(repo, { id: id(), userId: USER, name: 'Fresh', bestBefore: new Date(NOW.getTime() + 30 * DAY) });

    const got = await reasons(new ShoppingSummaryService(repo));
    expect(got).toEqual(
      expect.arrayContaining([['Old', 'EXPIRED'], ['Edge', 'EXPIRING_SOON'], ['Low', 'LOW_STOCK']]),
    );
    expect(got).toHaveLength(3);
  });

  it('honours a configured expiring window', async () => {
    await seedFoodItem(repo, { id: id(), userId: USER, name: 'Week', bestBefore: new Date(NOW.getTime() + 6 * DAY) });
    expect(await reasons(new ShoppingSummaryService(repo))).toEqual([]);
    expect(await reasons(new ShoppingSummaryService(repo, 7))).toEqual([['Week', 'EXPIRING_SOON']]);
  });

  it('is scoped to the user and excludes disposed items', async () => {
    const mine = await seedFoodItem(repo, { id: id(), userId: USER, name: 'Mine', bestBefore: new Date(NOW.getTime() - DAY) });
    await seedFoodItem(repo, { id: id(), userId: OTHER, name: 'Theirs', bestBefore: new Date(NOW.getTime() - DAY) });
    const gone = await seedFoodItem(repo, { id: id(), userId: USER, name: 'Gone', bestBefore: new Date(NOW.getTime() - DAY) });
    await repo.dispose(gone.id, USER, 'CONSUMED');

    const s = await new ShoppingSummaryService(repo).getSummary(USER);
    expect(s.totalItems).toBe(1);
    expect(Object.values(s.byCategory).flat()[0].name).toBe(mine.name);
  });
});
