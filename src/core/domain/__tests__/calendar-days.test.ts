import { describe, it, expect } from 'vitest';
import { expiryThreshold, isExpired, isExpiringSoon, FoodItem } from '../food-item.js';
import { toExpiryAlert } from '../expiry-alert.js';
import { buildShoppingSummary } from '../shopping-summary.js';

const NOW = new Date('2026-10-15T12:00:00.000Z');
const item = (bestBefore: string) =>
  ({ name: 'x', category: 'OTHER', quantity: 1, unit: 'UNITS', bestBefore: new Date(bestBefore) }) as FoodItem;

describe('UTC calendar day boundaries', () => {
  it.each([
    ['2026-10-14T23:59:59.999Z', -1, 'EXPIRED'],
    ['2026-10-15T00:00:00.000Z', 0, 'CRITICAL'],
    ['2026-10-15T23:59:59.999Z', 0, 'CRITICAL'],
    ['2026-10-16T00:00:00.000Z', 1, 'CRITICAL'],
    ['2026-10-18T23:59:59.999Z', 3, 'WARNING'],
  ])('%s is %i days away', (bestBefore, days, status) => {
    expect(toExpiryAlert(item(bestBefore), NOW)).toMatchObject({ daysUntilExpiry: days, status });
    expect(isExpired(item(bestBefore), NOW)).toBe(days < 0);
  });

  it('includes the whole last day of the window', () => {
    expect(expiryThreshold(NOW, 3).toISOString()).toBe('2026-10-18T23:59:59.999Z');
    expect(isExpiringSoon(item('2026-10-18T23:59:59.999Z'), 3, NOW)).toBe(true);
    expect(isExpiringSoon(item('2026-10-19T00:00:00.000Z'), 3, NOW)).toBe(false);
    expect(isExpiringSoon(item('2026-10-15T00:00:00.000Z'), 0, NOW)).toBe(true);
  });

  it('applies the same boundaries to the shopping summary', () => {
    const reason = (bestBefore: string) =>
      buildShoppingSummary([item(bestBefore)], NOW, 3).byCategory.OTHER?.[0]?.reason;
    expect(reason('2026-10-14T23:59:59.999Z')).toBe('EXPIRED');
    expect(reason('2026-10-15T00:00:00.000Z')).toBe('EXPIRING_SOON');
    expect(reason('2026-10-18T23:59:59.999Z')).toBe('EXPIRING_SOON');
    expect(reason('2026-10-19T00:00:00.000Z')).toBeUndefined();
  });
});
