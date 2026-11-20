import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { asyncHandler } from '../async-handler.js';
import { getUserId } from '../middleware/auth.middleware.js';
import { UnauthorizedError } from '../../../../application/auth.service.js';
import { NotFoundError } from '../../../../core/domain/errors.js';
import { errorHandler } from '../error-handler.js';
import type { Request } from 'express';

function appWith() {
  const app = express();
  app.get('/ok', asyncHandler(async (_req, res) => { res.json({ ok: true }); }));
  app.get('/reject', asyncHandler(async () => { throw new NotFoundError('nope'); }));
  app.get('/sync', asyncHandler(() => { throw new NotFoundError('sync nope'); }));
  app.use(errorHandler);
  return app;
}

describe('asyncHandler', () => {
  it('passes through successful responses', async () => {
    const res = await request(appWith()).get('/ok');
    expect(res.status).toBe(200);
  });
  it('forwards rejected promises to the error handler', async () => {
    const res = await request(appWith()).get('/reject');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'nope', code: 'NOT_FOUND' });
  });
  it('forwards synchronous throws to the error handler', async () => {
    const res = await request(appWith()).get('/sync');
    expect(res.status).toBe(404);
  });
});

describe('getUserId', () => {
  it('returns the user id when set', () => {
    expect(getUserId({ userId: 'u1' } as Request)).toBe('u1');
  });
  it('throws UnauthorizedError when unset', () => {
    expect(() => getUserId({} as Request)).toThrow(UnauthorizedError);
  });
});
