import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { Application } from 'express';
import { buildTestApp, seedFoodItem, registerTestUser } from './test-app.js';
import { InMemoryFoodItemRepository } from '../../../outbound/persistence/food-item.in-memory.repository.js';

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

describe('ExpiryAlertController (HTTP)', () => {
  let app: Application;
  let repo: InMemoryFoodItemRepository;
  let authHeader: string;
  let userId: string;

  beforeEach(async () => {
    ({ app, repo } = buildTestApp());
    ({ userId, authHeader } = await registerTestUser(app));
  });

  describe('GET /api/v1/alerts/expiry', () => {
    it('returns an empty array when nothing is expiring', async () => {
      const res = await request(app).get('/api/v1/alerts/expiry').set('Authorization', authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('returns alerts for items within the default window', async () => {
      await seedFoodItem(repo, { userId, 
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Yoghurt',
        bestBefore: daysFromNow(2),
      });

      const res = await request(app).get('/api/v1/alerts/expiry').set('Authorization', authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].item.name).toBe('Yoghurt');
      expect(res.body[0].status).toBe('CRITICAL');
    });

    it('respects the withinDays query param', async () => {
      await seedFoodItem(repo, { userId, 
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Yoghurt',
        bestBefore: daysFromNow(2),
      });

      const excluded = await request(app)
        .get('/api/v1/alerts/expiry').set('Authorization', authHeader)
        .query({ withinDays: 1 });
      expect(excluded.status).toBe(200);
      expect(excluded.body).toEqual([]);

      const included = await request(app)
        .get('/api/v1/alerts/expiry').set('Authorization', authHeader)
        .query({ withinDays: 3 });
      expect(included.status).toBe(200);
      expect(included.body).toHaveLength(1);
    });

    it('returns 400 when withinDays is not positive', async () => {
      const res = await request(app).get('/api/v1/alerts/expiry').set('Authorization', authHeader).query({ withinDays: -1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation Error');
    });

    it('returns 400 when withinDays is not numeric', async () => {
      const res = await request(app).get('/api/v1/alerts/expiry').set('Authorization', authHeader).query({ withinDays: 'soon' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/alerts/window', () => {
    const getWindow = (auth: string) =>
      request(app).get('/api/v1/alerts/window').set('Authorization', auth);

    it('requires a token', async () => {
      const res = await request(app).get('/api/v1/alerts/window');
      expect(res.status).toBe(401);
    });

    it('returns the default, then each user\'s saved value', async () => {
      expect((await getWindow(authHeader)).body).toEqual({ withinDays: 7 });

      const put = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', authHeader)
        .send({ alertWithinDays: 5, diet: null, intolerances: [], channel: 'console' });
      expect(put.status).toBe(200);
      expect((await getWindow(authHeader)).body).toEqual({ withinDays: 5 });

      const other = await registerTestUser(app, { email: 'other@example.com' });
      expect((await getWindow(other.authHeader)).body).toEqual({ withinDays: 7 });
    });
  });
});
