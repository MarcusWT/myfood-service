import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { UserRepositoryPort } from '../../../../../core/ports/outbound/user-repository.port.js';
import { ConflictError } from '../../../../../core/domain/errors.js';
import type { User } from '../../../../../core/domain/user.js';

export type UserRepoUnderTest = UserRepositoryPort & { close?: () => void };

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: '00000000-0000-4000-8000-000000000001',
  email: 'Alice@Example.com',
  passwordHash: 'hash',
  createdAt: new Date('2026-08-01T10:00:00.000Z'),
  ...overrides,
});

export function runUserRepositoryContract(
  label: string,
  factory: () => UserRepoUnderTest,
): void {
  describe(`UserRepository contract (${label})`, () => {
    let repo: UserRepoUnderTest;
    beforeEach(() => {
      repo = factory();
    });
    afterEach(() => repo.close?.());

    it('creates and finds by id, round-tripping createdAt as a Date', async () => {
      const user = makeUser();
      await repo.create(user);
      const found = await repo.findById(user.id);
      expect(found).toMatchObject({ id: user.id, email: user.email, passwordHash: 'hash' });
      expect(found!.createdAt).toBeInstanceOf(Date);
      expect(found!.createdAt.getTime()).toBe(user.createdAt.getTime());
    });

    it('finds by email case-insensitively', async () => {
      await repo.create(makeUser());
      expect((await repo.findByEmail('alice@example.com'))?.id).toBe(makeUser().id);
      expect((await repo.findByEmail('ALICE@EXAMPLE.COM'))?.id).toBe(makeUser().id);
    });

    it('returns null for unknown id or email', async () => {
      expect(await repo.findById('missing')).toBeNull();
      expect(await repo.findByEmail('nobody@example.com')).toBeNull();
    });

    it('rejects a duplicate email with ConflictError', async () => {
      await repo.create(makeUser());
      await expect(
        repo.create(makeUser({ id: '00000000-0000-4000-8000-000000000002', email: makeUser().email })),
      ).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    });

    it('rejects a case-variant duplicate email', async () => {
      await repo.create(makeUser());
      await expect(
        repo.create(makeUser({ id: '00000000-0000-4000-8000-000000000002', email: 'ALICE@example.COM' })),
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('folds ASCII case only: non-ASCII case variants are distinct emails', async () => {
      await repo.create(makeUser({ email: 'émile@example.com' }));
      await repo.create(
        makeUser({ id: '00000000-0000-4000-8000-000000000002', email: 'Émile@example.com' }),
      );
      expect((await repo.findByEmail('émile@EXAMPLE.com'))?.email).toBe('émile@example.com');
    });
  });
}
