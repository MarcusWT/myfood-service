import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { Application } from 'express';
import { buildTestApp, makeCreateFoodItemInput, registerTestUser } from './test-app.js';

describe('structured error responses', () => {
  let app: Application;
  let authHeader: string;

  beforeEach(async () => {
    ({ app } = buildTestApp());
    ({ authHeader } = await registerTestUser(app));
  });

  it('returns code, requestId and sanitised details for validation errors', async () => {
    const res = await request(app)
      .post('/api/v1/food-items')
      .set('Authorization', authHeader)
      .send(makeCreateFoodItemInput({ name: undefined }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    expect(res.body.details.length).toBeGreaterThan(0);
    for (const d of res.body.details) {
      expect(Object.keys(d).sort()).toEqual(['message', 'path']);
    }
  });

  it('returns DUPLICATE_ITEM for a duplicate item', async () => {
    const body = makeCreateFoodItemInput();
    await request(app).post('/api/v1/food-items').set('Authorization', authHeader).send(body);
    const res = await request(app)
      .post('/api/v1/food-items')
      .set('Authorization', authHeader)
      .send(body);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DUPLICATE_ITEM');
  });

  it('returns EMAIL_TAKEN for a duplicate registration', async () => {
    const creds = { email: 'dup@example.com', password: 'password123' };
    await request(app).post('/api/v1/auth/register').send(creds);
    const res = await request(app).post('/api/v1/auth/register').send(creds);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('returns UNAUTHORIZED when the header is missing and INVALID_CREDENTIALS on bad login', async () => {
    const a = await request(app).get('/api/v1/food-items');
    expect(a.status).toBe(401);
    expect(a.body.code).toBe('UNAUTHORIZED');
    expect(a.body.requestId).toEqual(expect.any(String));
    const b = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(b.status).toBe(401);
    expect(b.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns NOT_FOUND for a missing item and ROUTE_NOT_FOUND for an unknown route', async () => {
    const a = await request(app)
      .get('/api/v1/food-items/99999999-9999-4999-8999-999999999999')
      .set('Authorization', authHeader);
    expect(a.body.code).toBe('NOT_FOUND');
    const b = await request(app).get('/nope');
    expect(b.status).toBe(404);
    expect(b.body.code).toBe('ROUTE_NOT_FOUND');
  });

  it('echoes a safe inbound X-Request-Id and replaces an unsafe one', async () => {
    const ok = await request(app).get('/nope').set('X-Request-Id', 'abc-12345.XYZ');
    expect(ok.headers['x-request-id']).toBe('abc-12345.XYZ');
    expect(ok.body.requestId).toBe('abc-12345.XYZ');
    for (const bad of ['short', 'has space here!!', 'x'.repeat(200)]) {
      const res = await request(app).get('/nope').set('X-Request-Id', bad);
      expect(res.headers['x-request-id']).not.toBe(bad);
      expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it('exposes X-Request-Id to browsers via CORS', async () => {
    const res = await request(app).get('/health').set('Origin', 'http://example.com');
    expect(res.headers['access-control-expose-headers']).toContain('X-Request-Id');
  });
});
