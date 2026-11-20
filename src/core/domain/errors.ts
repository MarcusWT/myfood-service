import type { ErrorCode } from './error-codes.js';

export class NotFoundError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'NOT_FOUND') {
    super(message);
    this.code = code;
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'CONFLICT') {
    super(message);
    this.code = code;
    this.name = 'ConflictError';
  }
}

export class PreconditionFailedError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'PRECONDITION_FAILED') {
    super(message);
    this.code = code;
    this.name = 'PreconditionFailedError';
  }
}

export class PreconditionRequiredError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'PRECONDITION_REQUIRED') {
    super(message);
    this.code = code;
    this.name = 'PreconditionRequiredError';
  }
}

export const VERSION_MISMATCH_MESSAGE =
  'The item was modified by another request; reload it and retry';

export const duplicateItemMessage = (name: string, location: string): string =>
  `An item named '${name}' already exists in ${location}`;

export const restoreConflictMessage = (name: string, location: string): string =>
  `Cannot restore: an active item named '${name}' already exists in ${location}`;

export class LimitExceededError extends Error {
  readonly code: ErrorCode;

  constructor(message: string, code: ErrorCode = 'LIMIT_EXCEEDED') {
    super(message);
    this.code = code;
    this.name = 'LimitExceededError';
  }
}
