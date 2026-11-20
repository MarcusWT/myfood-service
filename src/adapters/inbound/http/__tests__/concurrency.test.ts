import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { Application } from 'express';
import { buildTestApp, makeCreateFoodItemInput, registerTestUser } from './test-app.js';

describe('optimistic concurrency and caching headers', () => {
  let app: Application;
  let auth: string;
  let id: string;

  beforeEach(async () => {
    ({ app } = buildTestApp());
    ({ authHeader: auth } = await registerTestUser(app));
    const res = await request(app)
      .post('/api/v1/food-items')
      .set('Authorization', auth)
      .send(makeCreateFoodItemInput());
    id = res.body.id;
  });

  const get = () => request(app).get(`/api/v1/food-items/${id}`).set('Authorization', auth);
  const patch = (ifMatch?: string, body: object = { notes: 'n' }) => {
    const r = request(app).patch(`/api/v1/food-items/${id}`).set('Authorization', auth);
    if (ifMatch !== undefined) r.set('If-Match', ifMatch);
    return r.send(body);
  };

  it('exposes version in the body and as a strong ETag on GET', async () => {
    const res = await get();
    expect(res.body.version).toBe(1);
    expect(res.headers.etag).toBe('"1"');
  });

  it('returns 304 for a matching If-None-Match and 200 for a stale one', async () => {
    const hit = await get().set('If-None-Match', '"1"');
    expect(hit.status).toBe(304);
    expect(hit.headers['cache-control']).toBe('no-store');
    expect((await get().set('If-None-Match', '"0"')).status).toBe(200);
  });

  it('PATCH with matching If-Match succeeds and returns the new ETag', async () => {
    const res = await patch('"1"');
    expect(res.status).toBe(200);
    expect(res.headers.etag).toBe('"2"');
    expect(res.body.version).toBe(2);
  });

  it('PATCH with a stale If-Match returns 412 PRECONDITION_FAILED', async () => {
    await patch();
    const res = await patch('"1"', { notes: 'late' });
    expect(res.status).toBe(412);
    expect(res.body.code).toBe('PRECONDITION_FAILED');
    expect((await get()).body.notes).toBe('n');
  });

  it('PATCH without If-Match still works, and * matches', async () => {
    expect((await patch()).status).toBe(200);
    expect((await patch('*')).status).toBe(200);
  });

  it.each(['W/"1"', 'abc', '"1", "2"', '1'])('rejects If-Match %s with 400', async (v) => {
    const res = await patch(v);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 (not 412) for a missing item', async () => {
    const res = await request(app)
      .patch('/api/v1/food-items/11111111-1111-4111-8111-111111111111')
      .set('Authorization', auth)
      .set('If-Match', '"1"')
      .send({ notes: 'x' });
    expect(res.status).toBe(404);
  });

  it('of two concurrent PATCHes with the same ETag exactly one wins', async () => {
    const results = await Promise.all([patch('"1"', { notes: 'a' }), patch('"1"', { notes: 'b' })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 412]);
  });

  it('bumps version on consume', async () => {
    await request(app)
      .post(`/api/v1/food-items/${id}/consume`)
      .set('Authorization', auth)
      .send({ amount: 1 });
    expect((await get()).headers.etag).toBe('"2"');
  });

  it('sends Cache-Control: no-store on /api/v1 responses but not health or docs', async () => {
    expect((await get()).headers['cache-control']).toBe('no-store');
    expect((await request(app).get('/api/v1/food-items')).headers['cache-control']).toBe('no-store');
    expect((await request(app).get('/health')).headers['cache-control']).toBeUndefined();
    const docs = await request(app).get('/api/docs.json');
    expect(docs.headers['cache-control']).toBeUndefined();
  });

  it('CORS preflight allows If-Match and exposes ETag', async () => {
    const pre = await request(app)
      .options(`/api/v1/food-items/${id}`)
      .set('Origin', 'http://example.com')
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'if-match,authorization');
    expect(pre.headers['access-control-allow-headers']).toMatch(/If-Match/i);
    const res = await get().set('Origin', 'http://example.com');
    expect(res.headers['access-control-expose-headers']).toMatch(/ETag/);
  });
});
