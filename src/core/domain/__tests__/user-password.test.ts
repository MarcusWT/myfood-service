import { describe, it, expect } from 'vitest';
import { RegisterInputSchema, LoginInputSchema } from '../user.js';

describe('password limits', () => {
  const reg = (password: string) => RegisterInputSchema.safeParse({ email: 'a@x.com', password }).success;
  it('accepts 72 ASCII bytes and rejects 73', () => {
    expect(reg('a'.repeat(72))).toBe(true);
    expect(reg('a'.repeat(73))).toBe(false);
  });
  it('counts bytes, not characters', () => {
    expect(reg('é'.repeat(36))).toBe(true);
    expect(reg('é'.repeat(37))).toBe(false);
    expect(reg('😀'.repeat(19))).toBe(false);
  });
  it('login accepts long passwords up to 1024', () => {
    expect(LoginInputSchema.safeParse({ email: 'a@x.com', password: 'a'.repeat(100) }).success).toBe(true);
    expect(LoginInputSchema.safeParse({ email: 'a@x.com', password: 'a'.repeat(1025) }).success).toBe(false);
  });
});
