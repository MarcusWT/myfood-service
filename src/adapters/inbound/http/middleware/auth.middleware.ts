import { Request, Response, NextFunction } from 'express';
import { AuthServicePort } from '../../../../core/ports/inbound/auth.port.js';
import { sendError } from '../error-handler.js';
import { UnauthorizedError } from '../../../../application/auth.service.js';

/**
 * Express module augmentation attaching the authenticated user id to the
 * request object once a valid Bearer token has been verified.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/** Returns the authenticated user id; `requireAuth` must have run earlier on the route. */
export function getUserId(req: Request): string {
  if (!req.userId) throw new UnauthorizedError('Authentication required');
  return req.userId;
}

export function createAuthMiddleware(authService: AuthServicePort) {
  return async function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      sendError(res, 401, 'UNAUTHORIZED', 'Missing or invalid Authorization header');
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    try {
      const userId = await authService.verifyToken(token);
      req.userId = userId;
      next();
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        sendError(res, 401, err.code, err.message);
        return;
      }
      next(err);
    }
  };
}
