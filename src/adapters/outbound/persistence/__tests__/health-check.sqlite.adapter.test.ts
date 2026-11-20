import { describe, it, expect, afterEach } from 'vitest';
import { SqliteHealthCheckAdapter } from '../health-check.sqlite.adapter.js';
import { SqliteFoodItemRepository } from '../food-item.sqlite.repository.js';

describe('SqliteHealthCheckAdapter', () => {
  let repo: SqliteFoodItemRepository;

  afterEach(() => {
    try {
      repo?.close();
    } catch {
      // already closed
    }
  });

  it('returns true when the repository can ping', async () => {
    repo = new SqliteFoodItemRepository(':memory:');
    await expect(new SqliteHealthCheckAdapter(repo).checkReadiness()).resolves.toBe(true);
  });

  it('returns false when the connection is closed/unusable', async () => {
    repo = new SqliteFoodItemRepository(':memory:');
    repo.close();
    await expect(new SqliteHealthCheckAdapter(repo).checkReadiness()).resolves.toBe(false);
  });

  it('returns false when ping rejects', async () => {
    const adapter = new SqliteHealthCheckAdapter({ ping: () => Promise.reject(new Error('x')) });
    await expect(adapter.checkReadiness()).resolves.toBe(false);
  });

  it('ping throws after close', () => {
    repo = new SqliteFoodItemRepository(':memory:');
    expect(() => repo.ping()).not.toThrow();
    repo.close();
    expect(() => repo.ping()).toThrow();
  });
});
