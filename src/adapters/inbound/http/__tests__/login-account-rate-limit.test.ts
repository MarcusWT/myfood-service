import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createLoginAccountRateLimiter } from '../middleware/rate-limit.middleware.js';

function buildApp(max = 2) {
  const app = express();
  app.use(express.json());
  app.post('/login', createLoginAccountRateLimiter({ forceEnable: true, max }), (req, res) => {
    if (req.body.password === 'good') res.json({ ok: true });
    else res.status(401).json({ error: 'Invalid email or password' });
  });
  return app;
}

const bad = (app: express.Express, email: string) =>
  request(app).post('/login').send({ email, password: 'bad' });

describe('createLoginAccountRateLimiter', () => {
  it('blocks after max failed attempts for the same email', async () => {
    const app = buildApp();
    expect((await bad(app, 'a@x.com')).status).toBe(401);
    expect((await bad(app, 'a@x.com')).status).toBe(401);
    expect((await bad(app, 'a@x.com')).status).toBe(429);
  });

  it('treats email case-insensitively', async () => {
    const app = buildApp();
    await bad(app, 'a@x.com');
    await bad(app, 'A@X.com ');
    expect((await bad(app, 'a@X.COM')).status).toBe(429);
  });

  it('does not block a different email from the same IP', async () => {
    const app = buildApp();
    await bad(app, 'a@x.com');
    await bad(app, 'a@x.com');
    expect((await bad(app, 'b@x.com')).status).toBe(401);
  });

  it('does not count successful logins', async () => {
    const app = buildApp();
    for (let i = 0; i < 5; i++) {
      const r = await request(app).post('/login').send({ email: 'a@x.com', password: 'good' });
      expect(r.status).toBe(200);
    }
    expect((await bad(app, 'a@x.com')).status).toBe(401);
  });

  it('returns the same 429 body regardless of account existence', async () => {
    const app = buildApp(1);
    await bad(app, 'known@x.com');
    await bad(app, 'unknown@x.com');
    const a = await bad(app, 'known@x.com');
    const b = await bad(app, 'unknown@x.com');
    expect(a.status).toBe(429);
    expect(a.body).toEqual(b.body);
  });

  it('is skipped under test env unless forceEnable', async () => {
    const app = express();
    app.use(express.json());
    app.post('/login', createLoginAccountRateLimiter({ max: 1 }), (_q, r) => { r.status(401).json({}); });
    for (let i = 0; i < 3; i++) {
      expect((await request(app).post('/login').send({ email: 'a@x.com' })).status).toBe(401);
    }
  });
});
