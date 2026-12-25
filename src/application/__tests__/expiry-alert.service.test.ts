import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ExpiryAlertService } from '../expiry-alert.service.js';
import { InMemoryFoodItemRepository } from '../../adapters/outbound/persistence/food-item.in-memory.repository.js';
import { InMemoryUserSettingsRepository } from '../../adapters/outbound/persistence/user-settings.in-memory.repository.js';
import { seedFoodItem } from '../../adapters/inbound/http/__tests__/test-app.js';

const NOW = new Date('2026-10-15T12:00:00.000Z');
const day = 86_400_000;
const userId = '22222222-2222-2222-2222-222222222222';

async function setup() {
  const repo = new InMemoryFoodItemRepository();
  const settings = new InMemoryUserSettingsRepository();
  await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111111', name: 'A', userId, bestBefore: new Date(NOW.getTime() + 2 * day) });
  await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111112', name: 'B', userId, bestBefore: new Date(NOW.getTime() + 6 * day) });
  await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111113', name: 'C', userId, bestBefore: new Date(NOW.getTime() + 20 * day) });
  return { repo, settings };
}

describe('ExpiryAlertService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('uses explicit > user setting > fallback > default', async () => {
    const { repo, settings } = await setup();
    const svc = new ExpiryAlertService(repo, { settings, defaultDays: 30 });
    expect(await svc.getAlerts(userId)).toHaveLength(3);
    expect(await svc.getAlerts(userId, undefined, { fallbackDays: 10 })).toHaveLength(2);
    await settings.upsert(userId, { alertWithinDays: 3, diet: null, intolerances: [], channel: 'console' });
    expect(await svc.getAlerts(userId, undefined, { fallbackDays: 10 })).toHaveLength(1);
    expect(await svc.getAlerts(userId, 25)).toHaveLength(3);
  });

  it('getWindowDays returns the user value, then the fallback, then the default', async () => {
    const { repo, settings } = await setup();
    const svc = new ExpiryAlertService(repo, { settings, defaultDays: 30 });
    expect(await svc.getWindowDays(userId)).toBe(30);
    expect(await svc.getWindowDays(userId, { fallbackDays: 10 })).toBe(10);
    await settings.upsert(userId, { alertWithinDays: null, diet: null, intolerances: [], channel: 'console' });
    expect(await svc.getWindowDays(userId)).toBe(30);
    await settings.upsert(userId, { alertWithinDays: 0, diet: null, intolerances: [], channel: 'console' });
    expect(await svc.getWindowDays(userId, { fallbackDays: 10 })).toBe(0);
  });

  it('defaults to 7 days without options', async () => {
    const { repo } = await setup();
    expect(await new ExpiryAlertService(repo).getAlerts(userId)).toHaveLength(2);
  });

  it('returns alerts sorted soonest first, with the window boundary inclusive', async () => {
    const { repo } = await setup();
    const alerts = await new ExpiryAlertService(repo).getAlerts(userId, 6);
    expect(alerts.map((a) => a.item.name)).toEqual(['A', 'B']);
    expect(alerts.map((a) => a.daysUntilExpiry)).toEqual([2, 6]);
    expect(await new ExpiryAlertService(repo).getAlerts(userId, 5)).toHaveLength(1);
  });

  it('includes already-expired items with a non-positive daysUntilExpiry', async () => {
    const { repo } = await setup();
    await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111114', name: 'Old', userId, bestBefore: new Date(NOW.getTime() - 2 * day) });
    const alerts = await new ExpiryAlertService(repo).getAlerts(userId, 1);
    expect(alerts.map((a) => a.item.name)).toEqual(['Old']);
    expect(alerts[0].daysUntilExpiry).toBeLessThan(0);
    expect(alerts[0].status).toBe('EXPIRED');
  });

  it('covers the whole last UTC day of the window', async () => {
    const repo = new InMemoryFoodItemRepository();
    await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111115', name: 'Last', userId, bestBefore: new Date('2026-10-18T23:59:59.999Z') });
    await seedFoodItem(repo, { id: '11111111-1111-1111-1111-111111111116', name: 'After', userId, bestBefore: new Date('2026-10-19T00:00:00.000Z') });
    const alerts = await new ExpiryAlertService(repo).getAlerts(userId, 3);
    expect(alerts.map((a) => [a.item.name, a.daysUntilExpiry])).toEqual([['Last', 3]]);
  });

  it('returns an empty list for a user with no items, other users, or only disposed items', async () => {
    const { repo } = await setup();
    const svc = new ExpiryAlertService(repo);
    expect(await svc.getAlerts('44444444-4444-4444-4444-444444444444')).toEqual([]);
    await repo.dispose('11111111-1111-1111-1111-111111111111', userId, 'CONSUMED');
    expect((await svc.getAlerts(userId, 3)).map((a) => a.item.name)).toEqual([]);
  });
});
