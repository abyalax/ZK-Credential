import { describe, expect, it } from 'vitest';
import { makeCreateUser } from '../../../src/application/index.js';
import { createIdentityHarness } from '../../support/identity-harness.js';

describe('makeCreateUser', () => {
  it('creates an active user with the hashed password stored, not the plaintext', async () => {
    const harness = createIdentityHarness();
    const result = await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.status).toBe('active');

    const stored = await harness.users.findCredentialsByUsername('alice');
    expect(stored?.passwordHash).not.toBe('correct-horse-battery');
  });

  it('rejects a duplicate username regardless of case', async () => {
    const harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    const result = await makeCreateUser(harness)({ username: 'Alice', password: 'another-password-1', role: 'issuer' });
    expect(result).toEqual({ ok: false, error: 'USERNAME_TAKEN' });
  });

  it('propagates a domain username rejection', async () => {
    const harness = createIdentityHarness();
    const result = await makeCreateUser(harness)({ username: '', password: 'correct-horse-battery', role: 'holder' });
    expect(result).toEqual({ ok: false, error: 'USERNAME_EMPTY' });
  });

  it('propagates a password-policy rejection', async () => {
    const harness = createIdentityHarness();
    const result = await makeCreateUser(harness)({ username: 'alice', password: 'short', role: 'holder' });
    expect(result).toEqual({ ok: false, error: 'PASSWORD_TOO_SHORT' });
  });
});
