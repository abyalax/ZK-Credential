import { createUser, normalizeUsername } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const draft = (overrides: Partial<Parameters<typeof createUser>[0]> = {}) => ({
  id: 'user-1',
  username: 'Alice.Holder',
  role: 'holder' as const,
  now: 1_000,
  ...overrides,
});

describe('createUser', () => {
  it('accepts a well-formed username and trims it', () => {
    const result = createUser(draft({ username: '  Alice.Holder  ' }));
    expect(result).toEqual({
      ok: true,
      value: { id: 'user-1', username: 'Alice.Holder', role: 'holder', status: 'active', createdAt: 1_000, updatedAt: 1_000 },
    });
  });

  it('rejects an empty username', () => {
    expect(createUser(draft({ username: '   ' }))).toEqual({ ok: false, error: 'USERNAME_EMPTY' });
  });

  it('rejects a username over the length limit', () => {
    expect(createUser(draft({ username: 'a'.repeat(65) }))).toEqual({ ok: false, error: 'USERNAME_TOO_LONG' });
  });

  it('rejects a username with disallowed characters', () => {
    expect(createUser(draft({ username: 'alice holder' }))).toEqual({ ok: false, error: 'USERNAME_INVALID_CHARACTERS' });
  });

  it('starts a new user as active', () => {
    const result = createUser(draft());
    expect(result.ok && result.value.status).toBe('active');
  });
});

describe('normalizeUsername', () => {
  it('lowercases and trims', () => {
    expect(normalizeUsername('  Alice.Holder ')).toBe('alice.holder');
  });
});
