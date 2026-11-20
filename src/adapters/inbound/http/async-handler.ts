import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Wraps a route handler so rejected promises and synchronous throws are
 * forwarded to `next(err)` (Express 4 does not do this for async handlers).
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler =>
  (req, res, next) => {
    Promise.resolve()
      .then(() => fn(req, res, next))
      .catch(next);
  };
