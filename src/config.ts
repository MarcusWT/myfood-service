import 'dotenv/config';
import path from 'path';

const MAX_TIMER_MS = 2_147_483_647;

function parseNumberEnv(
  name: string,
  raw: string | undefined,
  fallback: number,
  opts: { min: number; max?: number; integer?: boolean },
): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const { min, max = Number.POSITIVE_INFINITY, integer = true } = opts;
  const value = Number(raw);
  if (!Number.isFinite(value) || (integer && !Number.isInteger(value)) || value < min || value > max) {
    const range = Number.isFinite(max) ? `between ${min} and ${max}` : `at least ${min}`;
    throw new Error(
      `[Config] ${name} must be ${integer ? 'an integer' : 'a number'} ${range}; got '${raw}'.`,
    );
  }
  return value;
}

const expiryAlertDefaultDays = parseNumberEnv(
  'EXPIRY_ALERT_DEFAULT_DAYS',
  process.env.EXPIRY_ALERT_DEFAULT_DAYS,
  7,
  { min: 0, max: 3650 },
);

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseNumberEnv('PORT', process.env.PORT, 3000, { min: 0, max: 65535 }),
  dbPath: process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'myfood.db'),
  spoonacularApiKey: process.env.SPOONACULAR_API_KEY ?? '',
  spoonacularTimeoutMs: parseNumberEnv('SPOONACULAR_TIMEOUT_MS', process.env.SPOONACULAR_TIMEOUT_MS, 8000, { min: 1, max: MAX_TIMER_MS }),
  spoonacularEnrichmentTimeoutMs: parseNumberEnv('SPOONACULAR_ENRICHMENT_TIMEOUT_MS', process.env.SPOONACULAR_ENRICHMENT_TIMEOUT_MS, 5000, { min: 1, max: MAX_TIMER_MS }),
  recipeCacheTtlMs: parseNumberEnv('RECIPE_CACHE_TTL_MS', process.env.RECIPE_CACHE_TTL_MS, 600_000, { min: 1 }),
  recipeCacheMaxEntries: parseNumberEnv('RECIPE_CACHE_MAX_ENTRIES', process.env.RECIPE_CACHE_MAX_ENTRIES, 500, { min: 1 }),
  recipeMaxIngredients: parseNumberEnv('RECIPE_MAX_INGREDIENTS', process.env.RECIPE_MAX_INGREDIENTS, 10, { min: 1, max: 50 }),
  expiryAlertDefaultDays: expiryAlertDefaultDays,
  disposedRetentionDays: parseNumberEnv('DISPOSED_RETENTION_DAYS', process.env.DISPOSED_RETENTION_DAYS, 365, { min: 0, max: 36500 }),
  disposedPurgeIntervalMs: parseNumberEnv('DISPOSED_PURGE_INTERVAL_MS', process.env.DISPOSED_PURGE_INTERVAL_MS, 86_400_000, { min: 1, max: MAX_TIMER_MS }),
  notificationPollIntervalMs: parseNumberEnv(
    'NOTIFICATION_POLL_INTERVAL_MS',
    process.env.NOTIFICATION_POLL_INTERVAL_MS,
    3_600_000,
    { min: 1000, max: MAX_TIMER_MS },
  ),
  notificationWithinDays: parseNumberEnv(
    'NOTIFICATION_WITHIN_DAYS',
    process.env.NOTIFICATION_WITHIN_DAYS,
    expiryAlertDefaultDays,
    { min: 0, max: 3650 },
  ),
  shoppingExpiringWithinDays: parseNumberEnv(
    'SHOPPING_EXPIRING_WITHIN_DAYS',
    process.env.SHOPPING_EXPIRING_WITHIN_DAYS,
    3,
    { min: 0, max: 3650 },
  ),
  jwtSecret:
    process.env.JWT_SECRET ??
    (process.env.NODE_ENV === 'test' ? 'test-secret-not-for-production' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  rateLimitWindowMs: parseNumberEnv('RATE_LIMIT_WINDOW_MS', process.env.RATE_LIMIT_WINDOW_MS, 900_000, {
    min: 1,
    max: MAX_TIMER_MS,
  }),
  rateLimitMax: parseNumberEnv('RATE_LIMIT_MAX', process.env.RATE_LIMIT_MAX, 200, { min: 1 }),
  authRateLimitMax: parseNumberEnv('AUTH_RATE_LIMIT_MAX', process.env.AUTH_RATE_LIMIT_MAX, 10, { min: 1 }),
  loginRateLimitMax: parseNumberEnv('LOGIN_RATE_LIMIT_MAX', process.env.LOGIN_RATE_LIMIT_MAX, 5, { min: 1 }),
  bcryptCost: parseNumberEnv('BCRYPT_COST', process.env.BCRYPT_COST, process.env.NODE_ENV === 'test' ? 4 : 12, { min: 4, max: 15 }),
  docsEnabled: parseBooleanEnv('DOCS_ENABLED', process.env.DOCS_ENABLED, true),
  recipeRateLimitMax: parseNumberEnv('RECIPE_RATE_LIMIT_MAX', process.env.RECIPE_RATE_LIMIT_MAX, 20, { min: 1 }),
  bodyLimit: process.env.BODY_LIMIT ?? '100kb',
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  notificationChannels: parseNotificationChannels(process.env.NOTIFICATION_CHANNELS),
  notificationWebhookUrl: (process.env.NOTIFICATION_WEBHOOK_URL ?? '').trim(),
  notificationWebhookSecret: process.env.NOTIFICATION_WEBHOOK_SECRET ?? '',
  notificationWebhookTimeoutMs: parseNumberEnv(
    'NOTIFICATION_WEBHOOK_TIMEOUT_MS',
    process.env.NOTIFICATION_WEBHOOK_TIMEOUT_MS,
    5000,
    { min: 1, max: MAX_TIMER_MS },
  ),
} as const;

function parseNotificationChannels(raw: string | undefined): string[] {
  if (raw === undefined || raw.trim() === '') return ['console'];
  const names = [
    ...new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  for (const name of names) {
    if (name !== 'console' && name !== 'webhook') {
      throw new Error(`[Config] NOTIFICATION_CHANNELS contains unknown channel '${name}'; allowed: console, webhook.`);
    }
  }
  return names.length > 0 ? names : ['console'];
}

function parseBooleanEnv(name: string, value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'true' || v === '1') return true;
  if (v === 'false' || v === '0') return false;
  throw new Error(`[Config] ${name} must be 'true' or 'false' (got '${value}').`);
}

function parseTrustProxy(value: string | undefined): boolean | number {
  if (value === undefined || value === 'false') return false;
  if (value === 'true') return true;
  const numeric = Number(value);
  if (value.trim() !== '' && Number.isFinite(numeric) && numeric >= 0) return numeric;
  // Unparseable, non-empty value (e.g. a typo) — warn rather than silently
  // falling back to `false`, since a misconfigured TRUST_PROXY behind a real
  // reverse proxy would make express-rate-limit key on the proxy's IP for
  // every client without any visible indication something is wrong.
  console.warn(
    `[Config] TRUST_PROXY value '${value}' is not a recognized boolean/number; defaulting to false.`,
  );
  return false;
}

if (!config.spoonacularApiKey) {
  // Note: logger.ts imports config.ts, so the shared logger can't be used
  // here without introducing a circular import; console.warn is intentional.
  console.warn(
    '[Config] SPOONACULAR_API_KEY is not set. Recipe suggestions will fail.',
  );
}

if (!config.jwtSecret && config.nodeEnv !== 'test') {
  throw new Error(
    '[Config] JWT_SECRET is not set. Refusing to start outside the test environment ' +
      'because an empty JWT secret would allow anyone to forge authentication tokens. ' +
      'Set JWT_SECRET in your environment (see .env.example).',
  );
}

if (config.jwtSecret === 'change_me_to_a_long_random_secret' && config.nodeEnv !== 'test') {
  throw new Error(
    '[Config] JWT_SECRET is still set to the .env.example placeholder value. ' +
      'Refusing to start outside the test environment because this placeholder is ' +
      'publicly known and would allow anyone to forge authentication tokens. ' +
      'Set JWT_SECRET to a real, random secret.',
  );
}

if (config.notificationChannels.includes('webhook')) {
  let webhookUrlValid: boolean;
  try {
    const parsed = new URL(config.notificationWebhookUrl);
    webhookUrlValid = (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname !== '';
  } catch {
    webhookUrlValid = false;
  }
  if (!webhookUrlValid) {
    throw new Error(
      '[Config] NOTIFICATION_WEBHOOK_URL must be an http(s) URL when NOTIFICATION_CHANNELS includes webhook.',
    );
  }
  if (config.notificationWebhookUrl.toLowerCase().startsWith('http:') && config.nodeEnv !== 'test') {
    console.warn(
      '[Config] NOTIFICATION_WEBHOOK_URL uses plain http; alert payloads (including user emails) are sent unencrypted.',
    );
  }
  if (!config.notificationWebhookSecret && config.nodeEnv !== 'test') {
    console.warn(
      '[Config] NOTIFICATION_WEBHOOK_SECRET is empty; webhook payloads will be sent unsigned.',
    );
  }
}

if (config.nodeEnv === 'production' && !process.env.CORS_ORIGIN?.trim()) {
  throw new Error(
    '[Config] CORS_ORIGIN must be set in production (comma-separated origin allow-list; use "*" explicitly to allow any origin).',
  );
}

if (config.corsOrigin === '*' && config.nodeEnv !== 'test') {
  console.warn(
    '[Config] CORS_ORIGIN is not set; defaulting to "*" (allow any origin). ' +
      'This is fine for local development but should be set to an explicit, ' +
      'comma-separated allow-list of origins in any shared/production environment.',
  );
}
