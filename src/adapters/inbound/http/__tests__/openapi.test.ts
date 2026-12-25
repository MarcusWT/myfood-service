import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './test-app.js';

describe('OpenAPI documentation', () => {
  describe('GET /api/docs.json', () => {
    it('returns a valid OpenAPI 3.0 document describing all routes', async () => {
      const { app } = buildTestApp();

      const res = await request(app).get('/api/docs.json');

      expect(res.status).toBe(200);
      expect(res.body.openapi).toMatch(/^3\.0\./);
      expect(res.body.info).toMatchObject({ title: 'myfood-service' });

      const paths = Object.keys(res.body.paths);
      expect(paths).toEqual(
        expect.arrayContaining([
          '/health',
          '/health/ready',
          '/food-items',
          '/food-items/{id}',
          '/alerts/expiry',
          '/recipes/suggestions',
          '/shopping/summary',
        ]),
      );
    });
  });

  describe('route inventory', () => {
    it('matches the expected path + method projection (update the snapshot when routes change, then regenerate web/src/api/schema.d.ts)', async () => {
      const { app } = buildTestApp();
      const res = await request(app).get('/api/docs.json');
      const projection = Object.entries(res.body.paths as Record<string, Record<string, unknown>>)
        .map(([p, ops]) => `${Object.keys(ops).sort().join(',').toUpperCase()} ${p}`)
        .sort();
      expect(projection).toMatchInlineSnapshot(`
        [
          "DELETE,GET,PATCH /food-items/{id}",
          "DELETE,PATCH /shopping/list/{id}",
          "DELETE,PUT /recipes/favorites/{recipeId}",
          "GET /alerts/expiry",
          "GET /alerts/window",
          "GET /auth/me",
          "GET /food-items/export",
          "GET /food-items/history",
          "GET /food-items/shelf-life",
          "GET /food-items/shelf-life/table",
          "GET /health",
          "GET /health/ready",
          "GET /recipes/favorites",
          "GET /recipes/suggestions",
          "GET /shopping/summary",
          "GET /stats/waste",
          "GET,POST /food-items",
          "GET,POST /shopping/list",
          "GET,PUT /settings",
          "POST /auth/login",
          "POST /auth/register",
          "POST /food-items/{id}/consume",
          "POST /food-items/{id}/dispose",
          "POST /food-items/{id}/restore",
          "POST /shopping/list/clear-checked",
          "POST /shopping/list/import",
        ]
      `);
    });
  });

  describe('food item request schemas', () => {
    it('documents bestBefore format and nullable notes/minimumQuantity on PATCH', async () => {
      const { app } = buildTestApp();
      const res = await request(app).get('/api/docs.json');
      const resolve = (s: { $ref?: string }) =>
        s.$ref ? res.body.components.schemas[s.$ref.split('/').pop()!] : s;

      const create = resolve(
        res.body.paths['/food-items'].post.requestBody.content['application/json'].schema,
      );
      expect(create.properties.bestBefore).toMatchObject({
        type: 'string',
        format: 'date-time',
      });
      expect(create.properties.bestBefore.description).toMatch(/UTC midnight/);

      const patch = resolve(
        res.body.paths['/food-items/{id}'].patch.requestBody.content['application/json'].schema,
      );
      expect(patch.properties.bestBefore).toMatchObject({ type: 'string', format: 'date-time' });
      expect(patch.properties.notes.nullable).toBe(true);
      expect(patch.properties.minimumQuantity.nullable).toBe(true);
    });
  });

  describe('GET /api/docs', () => {
    it('serves the Swagger UI page', async () => {
      const { app } = buildTestApp();

      const res = await request(app).get('/api/docs/');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
    });
  });
});

describe('DOCS_ENABLED=false', () => {
  it('does not serve the docs routes', async () => {
    const { config } = await import('../../../../config.js');
    const mutable = config as { docsEnabled: boolean };
    mutable.docsEnabled = false;
    try {
      const { app } = buildTestApp();
      expect((await request(app).get('/api/docs.json')).status).toBe(404);
      expect((await request(app).get('/api/docs/')).status).toBe(404);
    } finally {
      mutable.docsEnabled = true;
    }
  });
});
