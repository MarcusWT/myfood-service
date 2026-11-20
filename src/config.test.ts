import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import path from 'path';

vi.mock('dotenv/config', () => ({}));

const NUMERIC_VARS = [
  'PORT',
  'DB_PATH',
  'EXPIRY_ALERT_DEFAULT_DAYS',
  'NOTIFICATION_POLL_INTERVAL_MS',
  'NOTIFICATION_WITHIN_DAYS',
  'RATE_LIMIT_WINDOW_MS',
  'RATE_LIMIT_MAX',
  'AUTH_RATE_LIMIT_MAX',
  'RECIPE_RATE_LIMIT_MAX',
  'TRUST_PROXY',
];

let saved: NodeJS.ProcessEnv;
let warn: ReturnType<typeof vi.spyOn>;

async function load() {
  vi.resetModules();
  return (await import('./config.js')).config;
}

beforeEach(() => {
  saved = { ...process.env };
  for (const v of NUMERIC_VARS) delete process.env[v];
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  process.env = saved;
  warn.mockRestore();
});

describe('config', () => {
  it('uses defaults', async () => {
    const c = await load();
    expect(c.port).toBe(3000);
    expect(c.expiryAlertDefaultDays).toBe(7);
    expect(c.notificationPollIntervalMs).toBe(3_600_000);
    expect(c.notificationWithinDays).toBe(7);
    expect(c.rateLimitWindowMs).toBe(900_000);
    expect(c.rateLimitMax).toBe(200);
    expect(c.authRateLimitMax).toBe(10);
    expect(c.recipeRateLimitMax).toBe(20);
    expect(c.trustProxy).toBe(false);
  });

  it('defaults DB_PATH relative to cwd and honours override', async () => {
    expect((await load()).dbPath).toBe(path.resolve(process.cwd(), 'data', 'myfood.db'));
    process.env.DB_PATH = ':memory:';
    expect((await load()).dbPath).toBe(':memory:');
  });

  it.each(['abc', 'NaN', 'Infinity', '-1', '70000', '3.5'])('rejects PORT=%s', async (v) => {
    process.env.PORT = v;
    await expect(load()).rejects.toThrow(/PORT/);
  });

  describe('webhook channel', () => {
    beforeEach(() => {
      process.env.NOTIFICATION_CHANNELS = 'webhook';
    });
    it.each(['', 'ftp://x.test/h', 'not a url', 'https://', 'http:/'])('rejects URL %j', async (u) => {
      process.env.NOTIFICATION_WEBHOOK_URL = u;
      await expect(load()).rejects.toThrow(/NOTIFICATION_WEBHOOK_URL/);
    });
    it('accepts https URLs', async () => {
      process.env.NOTIFICATION_WEBHOOK_URL = 'https://hooks.example.com/a?b=1';
      expect((await load()).notificationWebhookUrl).toBe('https://hooks.example.com/a?b=1');
    });
    it('warns about an empty secret outside test env', async () => {
      process.env.NOTIFICATION_WEBHOOK_URL = 'https://hooks.example.com/a';
      process.env.NODE_ENV = 'development';
      process.env.JWT_SECRET = 'x'.repeat(40);
      process.env.CORS_ORIGIN = 'https://a.test';
      delete process.env.NOTIFICATION_WEBHOOK_SECRET;
      await load();
      expect(warn.mock.calls.flat().join(' ')).toMatch(/NOTIFICATION_WEBHOOK_SECRET is empty/);
    });
  });

  it('treats empty PORT as default', async () => {
    process.env.PORT = '';
    expect((await load()).port).toBe(3000);
  });

  it.each(['abc', '0', '999', '1e12'])('rejects poll interval %s', async (v) => {
    process.env.NOTIFICATION_POLL_INTERVAL_MS = v;
    await expect(load()).rejects.toThrow(/NOTIFICATION_POLL_INTERVAL_MS/);
  });

  it('accepts poll interval 5000', async () => {
    process.env.NOTIFICATION_POLL_INTERVAL_MS = '5000';
    expect((await load()).notificationPollIntervalMs).toBe(5000);
  });

  it.each([
    ['EXPIRY_ALERT_DEFAULT_DAYS', '-1'],
    ['EXPIRY_ALERT_DEFAULT_DAYS', '3651'],
    ['NOTIFICATION_WITHIN_DAYS', 'abc'],
    ['NOTIFICATION_WITHIN_DAYS', '4000'],
    ['RATE_LIMIT_WINDOW_MS', '0'],
    ['RATE_LIMIT_WINDOW_MS', '2147483648'],
    ['RATE_LIMIT_MAX', '0'],
    ['AUTH_RATE_LIMIT_MAX', 'x'],
    ['RECIPE_RATE_LIMIT_MAX', '1.5'],
  ])('rejects %s=%s', async (name, value) => {
    process.env[name] = value;
    await expect(load()).rejects.toThrow(new RegExp(name));
  });

  it('NOTIFICATION_WITHIN_DAYS falls back to EXPIRY_ALERT_DEFAULT_DAYS', async () => {
    process.env.EXPIRY_ALERT_DEFAULT_DAYS = '14';
    expect((await load()).notificationWithinDays).toBe(14);
    process.env.NOTIFICATION_WITHIN_DAYS = '3';
    expect((await load()).notificationWithinDays).toBe(3);
  });

  it.each([
    ['true', true],
    ['false', false],
    ['1', 1],
    ['2', 2],
  ])('TRUST_PROXY=%s', async (v, expected) => {
    process.env.TRUST_PROXY = v;
    expect((await load()).trustProxy).toBe(expected);
  });

  it.each(['-1', 'Infinity', 'banana'])('TRUST_PROXY=%s warns and defaults to false', async (v) => {
    process.env.TRUST_PROXY = v;
    expect((await load()).trustProxy).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('TRUST_PROXY'));
  });

  describe('Spoonacular / recipe cache vars', () => {
    const VARS = [
      'SPOONACULAR_TIMEOUT_MS',
      'SPOONACULAR_ENRICHMENT_TIMEOUT_MS',
      'RECIPE_CACHE_TTL_MS',
      'RECIPE_CACHE_MAX_ENTRIES',
    ];
    beforeEach(() => {
      for (const v of VARS) delete process.env[v];
    });

    it('uses defaults', async () => {
      const c = await load();
      expect(c.spoonacularTimeoutMs).toBe(8000);
      expect(c.spoonacularEnrichmentTimeoutMs).toBe(5000);
      expect(c.recipeCacheTtlMs).toBe(600_000);
      expect(c.recipeCacheMaxEntries).toBe(500);
    });

    it('accepts overrides', async () => {
      process.env.SPOONACULAR_TIMEOUT_MS = '1234';
      process.env.SPOONACULAR_ENRICHMENT_TIMEOUT_MS = '2345';
      process.env.RECIPE_CACHE_TTL_MS = '3456';
      process.env.RECIPE_CACHE_MAX_ENTRIES = '7';
      const c = await load();
      expect(c.spoonacularTimeoutMs).toBe(1234);
      expect(c.spoonacularEnrichmentTimeoutMs).toBe(2345);
      expect(c.recipeCacheTtlMs).toBe(3456);
      expect(c.recipeCacheMaxEntries).toBe(7);
    });

    it.each(VARS.flatMap((v) => ['abc', '0', '-5', '1.5'].map((x) => [v, x])))(
      'rejects %s=%s',
      async (name, value) => {
        process.env[name] = value;
        await expect(load()).rejects.toThrow(name);
      },
    );
  });
});

describe('auth hardening config', () => {
  it('defaults: bcrypt cost 4 under test, login limit 5, docs enabled', async () => {
    const c = await load();
    expect(c.bcryptCost).toBe(4);
    expect(c.loginRateLimitMax).toBe(5);
    expect(c.docsEnabled).toBe(true);
  });

  it('BCRYPT_COST override and bounds', async () => {
    process.env.BCRYPT_COST = '12';
    expect((await load()).bcryptCost).toBe(12);
    for (const bad of ['3', '16', 'abc']) {
      process.env.BCRYPT_COST = bad;
      await expect(load()).rejects.toThrow('BCRYPT_COST');
    }
  });

  it('DOCS_ENABLED parsing', async () => {
    process.env.DOCS_ENABLED = 'false';
    expect((await load()).docsEnabled).toBe(false);
    process.env.DOCS_ENABLED = 'maybe';
    await expect(load()).rejects.toThrow('DOCS_ENABLED');
  });

  it('production without CORS_ORIGIN throws; explicit value or * is accepted', async () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'a-real-secret-value-for-tests';
    delete process.env.CORS_ORIGIN;
    await expect(load()).rejects.toThrow('CORS_ORIGIN');
    process.env.CORS_ORIGIN = 'https://app.example.com';
    expect((await load()).corsOrigin).toBe('https://app.example.com');
    process.env.CORS_ORIGIN = '*';
    expect((await load()).corsOrigin).toBe('*');
  });
});

describe('config gaps: JWT secret, channels, retention, shopping window', () => {
  const outsideTest = () => {
    process.env.NODE_ENV = 'development';
    process.env.CORS_ORIGIN = 'https://app.example.com';
  };

  it('falls back to a fixed JWT secret under test only', async () => {
    delete process.env.JWT_SECRET;
    expect((await load()).jwtSecret).toBeTruthy();
  });

  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['the .env.example placeholder', 'change_me_to_a_long_random_secret'],
  ])('refuses to start outside test with a JWT secret that is %s', async (_l, value) => {
    outsideTest();
    if (value === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = value;
    await expect(load()).rejects.toThrow('JWT_SECRET');
  });

  it('accepts a real JWT secret outside test', async () => {
    outsideTest();
    process.env.JWT_SECRET = 'a-real-secret-value-for-tests';
    expect((await load()).jwtSecret).toBe('a-real-secret-value-for-tests');
  });

  it.each([
    [undefined, ['console']],
    ['', ['console']],
    [' , ', ['console']],
    ['console', ['console']],
    ['console, console', ['console']],
  ])('NOTIFICATION_CHANNELS=%j parses to %j', async (raw, expected) => {
    if (raw === undefined) delete process.env.NOTIFICATION_CHANNELS;
    else process.env.NOTIFICATION_CHANNELS = raw;
    expect((await load()).notificationChannels).toEqual(expected);
  });

  it('rejects an unknown notification channel', async () => {
    process.env.NOTIFICATION_CHANNELS = 'console,sms';
    await expect(load()).rejects.toThrow(/sms/);
  });

  it('rejects the webhook channel without a valid http(s) URL', async () => {
    process.env.NOTIFICATION_CHANNELS = 'webhook';
    process.env.NOTIFICATION_WEBHOOK_URL = 'ftp://example.com/hook';
    await expect(load()).rejects.toThrow('NOTIFICATION_WEBHOOK_URL');
  });

  it('DISPOSED_RETENTION_DAYS: default 365, 0 allowed (disables purge), bounds enforced', async () => {
    delete process.env.DISPOSED_RETENTION_DAYS;
    expect((await load()).disposedRetentionDays).toBe(365);
    process.env.DISPOSED_RETENTION_DAYS = '0';
    expect((await load()).disposedRetentionDays).toBe(0);
    process.env.DISPOSED_RETENTION_DAYS = '36501';
    await expect(load()).rejects.toThrow('DISPOSED_RETENTION_DAYS');
    process.env.DISPOSED_RETENTION_DAYS = '-1';
    await expect(load()).rejects.toThrow('DISPOSED_RETENTION_DAYS');
  });

  it('SHOPPING_EXPIRING_WITHIN_DAYS: default 3, override, bounds enforced', async () => {
    delete process.env.SHOPPING_EXPIRING_WITHIN_DAYS;
    expect((await load()).shoppingExpiringWithinDays).toBe(3);
    process.env.SHOPPING_EXPIRING_WITHIN_DAYS = '0';
    expect((await load()).shoppingExpiringWithinDays).toBe(0);
    process.env.SHOPPING_EXPIRING_WITHIN_DAYS = '3651';
    await expect(load()).rejects.toThrow('SHOPPING_EXPIRING_WITHIN_DAYS');
  });

  it('CORS_ORIGIN defaults to * and BODY_LIMIT / LOG_LEVEL / JWT_EXPIRES_IN have defaults', async () => {
    delete process.env.CORS_ORIGIN;
    delete process.env.BODY_LIMIT;
    delete process.env.JWT_EXPIRES_IN;
    const c = await load();
    expect(c.corsOrigin).toBe('*');
    expect(c.bodyLimit).toBe('100kb');
    expect(c.jwtExpiresIn).toBe('24h');
  });
});
