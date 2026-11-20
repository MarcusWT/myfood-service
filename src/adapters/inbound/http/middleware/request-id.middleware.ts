import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      id: string;
    }
  }
}

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

export function requestId(): RequestHandler {
  return (req, res, next) => {
    const inbound = req.header('x-request-id');
    const id = inbound && SAFE_REQUEST_ID.test(inbound) ? inbound : randomUUID();
    req.id = id;
    res.locals.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  };
}
