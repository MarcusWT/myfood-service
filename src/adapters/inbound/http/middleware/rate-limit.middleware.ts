import rateLimit, { ipKeyGenerator, type Store } from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import { sendError } from '../error-handler.js';
import { ErrorCode } from '../../../../core/domain/error-codes.js';
import { config } from '../../../../config.js';

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  /**
   * Optional shared store. Default is the in-process MemoryStore, so counters
   * are per-instance and reset on restart; pass e.g. a Redis store when
   * running several replicas.
   */
  store?: Store;
}

/**
 * Builds an express-rate-limit middleware.
 *
 * In the `test` environment the limiter is skipped by default (returns
 * `true` from `skip`), mirroring the pattern used for morgan request
 * logging (`request-logger.middleware.ts`) and pino (`logger.ts`) — the
 * existing HTTP integration test suite fires many rapid sequential requests
 * against the same app instance and would otherwise trip these limits.
 *
 * Pass `forceEnable: true` (used only by rate-limit-specific tests) to
 * exercise the real 429 behaviour even under `NODE_ENV=test`.
 */
export function createRateLimiter(
  options: RateLimiterOptions,
  { forceEnable = false }: { forceEnable?: boolean } = {},
): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(options.keyGenerator ? { keyGenerator: options.keyGenerator } : {}),
    ...(options.skipSuccessfulRequests ? { skipSuccessfulRequests: true } : {}),
    ...(options.store ? { store: options.store } : {}),
    skip: () => config.nodeEnv === 'test' && !forceEnable,
    handler: (_req, res) => {
      sendError(res, 429, ErrorCode.RATE_LIMITED, options.message ?? 'Too many requests, please try again later.');
    },
  });
}

/** General limiter applied to all `/api/v1` routes. */
export function createGeneralRateLimiter(
  overrides: { forceEnable?: boolean } = {},
): RequestHandler {
  return createRateLimiter(
    {
      windowMs: config.rateLimitWindowMs,
      max: config.rateLimitMax,
      message: 'Too many requests, please try again later.',
    },
    overrides,
  );
}

/** Stricter limiter for `/auth/register` and `/auth/login` (brute-force / enumeration mitigation). */
export function createAuthRateLimiter(
  overrides: { forceEnable?: boolean } = {},
): RequestHandler {
  return createRateLimiter(
    {
      windowMs: config.rateLimitWindowMs,
      max: config.authRateLimitMax,
      message: 'Too many authentication attempts, please try again later.',
    },
    overrides,
  );
}

/** Stricter limiter for `/recipes/suggestions`, which proxies the metered Spoonacular API. */
export function createRecipeRateLimiter(
  overrides: { forceEnable?: boolean } = {},
): RequestHandler {
  return createRateLimiter(
    {
      windowMs: config.rateLimitWindowMs,
      max: config.recipeRateLimitMax,
      message: 'Too many recipe suggestion requests, please try again later.',
    },
    overrides,
  );
}

/**
 * Per-account login limiter keyed on IP + normalised email. Counts only failed
 * logins, so the legitimate user is not locked out by their own successes.
 * The key is derived from the request alone, so responses are identical for
 * existing and non-existing accounts.
 */
export function createLoginAccountRateLimiter(
  overrides: { forceEnable?: boolean; max?: number; windowMs?: number } = {},
): RequestHandler {
  const { forceEnable, max, windowMs } = overrides;
  return createRateLimiter(
    {
      windowMs: windowMs ?? config.rateLimitWindowMs,
      max: max ?? config.loginRateLimitMax,
      message: 'Too many failed login attempts for this account, please try again later.',
      skipSuccessfulRequests: true,
      keyGenerator: (req) => {
        const email = String(
          (req.body as { email?: unknown } | undefined)?.email ?? '',
        )
          .trim()
          .toLowerCase()
          .slice(0, 254);
        return `${ipKeyGenerator(req.ip ?? '')}|${email}`;
      },
    },
    { forceEnable },
  );
}
