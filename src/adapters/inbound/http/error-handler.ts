import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import {
  NotFoundError,
  ConflictError,
  LimitExceededError,
  PreconditionFailedError,
  PreconditionRequiredError,
} from '../../../core/domain/errors.js';
import { ErrorCode } from '../../../core/domain/error-codes.js';
import { UnauthorizedError } from '../../../application/auth.service.js';
import { logger } from '../../../logger.js';

export interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

const MAX_ISSUES = 50;

export function sanitizeIssues(error: ZodError): ValidationIssue[] {
  return error.errors.slice(0, MAX_ISSUES).map((i) => ({ path: i.path, message: i.message }));
}

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: ValidationIssue[],
): void {
  const requestId = (res.locals?.requestId as string | undefined) ?? undefined;
  res.status(status).json({
    error: message,
    code,
    ...(requestId ? { requestId } : {}),
    ...(details ? { details } : {}),
  });
}

function isPayloadTooLargeError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    ('type' in err && (err as { type?: unknown }).type === 'entity.too.large')
  );
}

function isMalformedJsonError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { type?: unknown }).type === 'entity.parse.failed'
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    sendError(res, 400, ErrorCode.VALIDATION_ERROR, 'Validation Error', sanitizeIssues(err));
    return;
  }

  if (err instanceof NotFoundError) {
    sendError(res, 404, err.code, err.message);
    return;
  }

  if (err instanceof ConflictError) {
    sendError(res, 409, err.code, err.message);
    return;
  }

  if (err instanceof PreconditionFailedError) {
    sendError(res, 412, err.code, err.message);
    return;
  }

  if (err instanceof PreconditionRequiredError) {
    sendError(res, 428, err.code, err.message);
    return;
  }

  if (err instanceof LimitExceededError) {
    sendError(res, 422, err.code, err.message);
    return;
  }

  if (err instanceof UnauthorizedError) {
    sendError(res, 401, err.code, err.message);
    return;
  }

  // body-parser throws a PayloadTooLargeError (type 'entity.too.large') when
  // a request body exceeds express.json({ limit }) — surface it as a proper
  // 413 rather than falling through to the generic 500 branch below.
  if (isPayloadTooLargeError(err)) {
    sendError(res, 413, ErrorCode.PAYLOAD_TOO_LARGE, 'Payload too large');
    return;
  }

  // Never log err/err.body here: body-parser attaches the raw request body.
  if (isMalformedJsonError(err)) {
    sendError(res, 400, ErrorCode.MALFORMED_JSON, 'Malformed JSON');
    return;
  }

  // Log only a minimal, known-safe subset of the error rather than the raw
  // caught object: body-parser attaches the raw unparsed request body (which
  // may contain plaintext passwords or other sensitive fields) as `.body` on
  // the SyntaxError it throws for malformed JSON, and logging `{ err }`
  // directly would serialize that straight into log output.
  const safeError =
    err instanceof Error
      ? { name: err.name, message: err.message, stack: err.stack }
      : { message: String(err) };
  logger.error({ requestId: res.locals?.requestId, err: safeError }, '[Unhandled Error]');
  sendError(res, 500, ErrorCode.INTERNAL_ERROR, 'Internal Server Error');
}

export function notFoundHandler(_req: Request, res: Response): void {
  sendError(res, 404, ErrorCode.ROUTE_NOT_FOUND, 'Route not found');
}
