import { makeCreateUser, makeListUsers } from '@zk-credential/core/src/application/index.js';
import { describe, expect, it } from 'vitest';
import { createHarnessWithAlice, createIdentityHarness } from '../../support/identity-harness.js';

describe('makeListUsers', () => {
  it('lists accounts oldest first, without password hashes', async () => {
    const harness = await createHarnessWithAlice();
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
