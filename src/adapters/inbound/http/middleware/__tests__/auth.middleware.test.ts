import { describe, it, expect, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { createAuthMiddleware, getUserId } from '../auth.middleware.js';
import { UnauthorizedError } from '../../../../../application/auth.service.js';
import type { AuthServicePort } from '../../../../../core/ports/inbound/auth.port.js';

function run(header: string | undefined, verifyToken: AuthServicePort['verifyToken'] = vi.fn().mockResolvedValue('user-1')) {
  const authService = { verifyToken } as unknown as AuthServicePort;
  const req = { headers: header === undefined ? {} : { authorization: header } } as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    locals: {},
    getHeader: vi.fn(),
  } as unknown as Response;
  const next = vi.fn() as unknown as NextFunction;
  return createAuthMiddleware(authService)(req, res, next).then(() => ({ req, res, next, verifyToken }));
}

describe('auth middleware header handling', () => {
  it.each([
    ['a missing header', undefined],
    ['an empty header', ''],
    ['a non-Bearer scheme', 'Basic abc123'],
    ['a lowercase scheme', 'bearer abc123'],
    ['a bare scheme without a space', 'Bearer'],
    ['a token glued to the scheme', 'Bearerabc'],
  ])('rejects %s with 401 without verifying', async (_label, header) => {
    const { res, next, verifyToken } = await run(header);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    expect(verifyToken).not.toHaveBeenCalled();
  });

  it('passes the token to verifyToken and sets req.userId', async () => {
    const { req, next, verifyToken } = await run('Bearer abc123');
    expect(verifyToken).toHaveBeenCalledWith('abc123');
    expect(req.userId).toBe('user-1');
    expect(next).toHaveBeenCalledWith();
  });

  it.each([
    ['extra spaces', 'Bearer   abc123', 'abc123'],
    ['trailing whitespace', 'Bearer abc123  ', 'abc123'],
  ])('trims a token with %s', async (_label, header, token) => {
    const { verifyToken } = await run(header);
    expect(verifyToken).toHaveBeenCalledWith(token);
  });

  it('"Bearer " with an empty token is sent to verifyToken, which rejects it', async () => {
    const verify = vi.fn().mockRejectedValue(new UnauthorizedError('Invalid token'));
    const { res, next } = await run('Bearer ', verify);
    expect(verify).toHaveBeenCalledWith('');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('maps UnauthorizedError from verifyToken to 401', async () => {
    const verify = vi.fn().mockRejectedValue(new UnauthorizedError('Token expired'));
    const { res, next } = await run('Bearer abc', verify);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards unexpected errors to next(err)', async () => {
    const boom = new Error('db down');
    const verify = vi.fn().mockRejectedValue(boom);
    const { res, next } = await run('Bearer abc', verify);
    expect(next).toHaveBeenCalledWith(boom);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('getUserId', () => {
  it('returns req.userId when set and throws UnauthorizedError otherwise', () => {
    expect(getUserId({ userId: 'u1' } as Request)).toBe('u1');
    expect(() => getUserId({} as Request)).toThrow(UnauthorizedError);
  });
});
