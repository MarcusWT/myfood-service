import { daysUntil, expiryState, expiryText, urgencyOf } from './expiry';

describe('expiry helpers', () => {
  it('counts local calendar days, not 24h periods', () => {
    const now = new Date(2026, 0, 10, 12, 0);
    const at = (day: number, h: number, m = 0) => new Date(2026, 0, day, h, m).toISOString();
    expect(daysUntil(null, now)).toBeNull();
    expect(daysUntil(at(10, 0), now)).toBe(0);
    expect(daysUntil(at(10, 23, 59), now)).toBe(0);
    expect(daysUntil(at(11, 0), now)).toBe(1);
    expect(daysUntil(at(9, 23, 59), now)).toBe(-1);
    expect(daysUntil(at(12, 1), now)).toBe(2);
  });

  describe('in a non-UTC timezone', () => {
    beforeEach(() => {
      vi.stubEnv('TZ', 'America/New_York');
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('uses the local date and is unaffected by DST', () => {
      // 22:00 on 7 March in New York is already 8 March in UTC.
      const now = new Date('2026-03-08T03:00:00Z');
      expect(now.getDate()).toBe(7);
      expect(daysUntil('2026-03-08T04:59:00Z', now)).toBe(0);
      // 8 March is only 23 hours long.
      expect(daysUntil('2026-03-09T04:00:00Z', now)).toBe(2);
      expect(daysUntil('2026-03-07T04:59:00Z', now)).toBe(-1);
    });
  });

  it('classifies states', () => {
    expect(expiryState(null)).toBe('none');
    expect(expiryState(-1)).toBe('expired');
    expect(expiryState(0)).toBe('today');
    expect(expiryState(3)).toBe('soon');
    expect(expiryState(4)).toBe('ok');
    expect(expiryState(5, 7)).toBe('soon');
  });

  it('pins text outputs', () => {
    expect(expiryText(-2)).toBe('Expired 2 days ago');
    expect(expiryText(-1)).toBe('Expired yesterday');
    expect(expiryText(0)).toBe('Expires today');
    expect(expiryText(1)).toBe('Expires tomorrow');
    expect(expiryText(3)).toBe('Expires in 3 days');
  });
});

describe('urgencyOf', () => {
  it('groups expiry states', () => {
    expect((['none', 'expired', 'today', 'soon', 'ok'] as const).map(urgencyOf)).toEqual([
      'none',
      'urgent',
      'urgent',
      'soon',
      'none',
    ]);
  });
});
