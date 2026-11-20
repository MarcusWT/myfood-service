import { describe, it, expect } from 'vitest';
import { toApiError } from './errors';

describe('toApiError', () => {
  it('reads code, requestId and issues from a structured body', async () => {
    const res = new Response(
      JSON.stringify({
        error: 'Validation Error',
        code: 'VALIDATION_ERROR',
        requestId: 'req-12345',
        details: [{ path: ['a', 0], message: 'bad' }],
      }),
      { status: 400 },
    );
    const err = await toApiError(res);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.requestId).toBe('req-12345');
    expect(err.issues).toEqual([{ path: 'a.0', message: 'bad' }]);
  });

  it('falls back to the X-Request-Id header for non-JSON bodies', async () => {
    const res = new Response('oops', { status: 502, headers: { 'X-Request-Id': 'hdr-12345' } });
    const err = await toApiError(res);
    expect(err.requestId).toBe('hdr-12345');
    expect(err.code).toBeUndefined();
  });
});
