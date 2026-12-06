import { describe, expect, it } from 'vitest';
import { makeCreateUser, makeListUsers } from '../../../src/application/index.js';
import { createIdentityHarness } from '../../support/identity-harness.js';

describe('makeListUsers', () => {
  it('lists accounts oldest first, without password hashes', async () => {
    const harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    harness.clock.advance(1_000);
    await makeCreateUser(harness)({ username: 'bob', password: 'another-strong-pw', role: 'issuer' });

    const users = await makeListUsers(harness)();

    expect(users.map((user) => user.username)).toEqual(['alice', 'bob']);
    expect(users.every((user) => !('passwordHash' in user))).toBe(true);
  });

  it('returns an empty list when no accounts exist', async () => {
    const harness = createIdentityHarness();
    expect(await makeListUsers(harness)()).toEqual([]);
  });
});
