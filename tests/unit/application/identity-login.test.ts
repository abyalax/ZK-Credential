import { makeLogin } from '@zk-credential/core/src/application/index.js';
import { MAX_LOGIN_FAILURES } from '@zk-credential/core/src/domain/index.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHarnessWithAlice, type createIdentityHarness, userIdOf } from '../../support/identity-harness.js';

describe('makeLogin', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  beforeEach(async () => {
    harness = await createHarnessWithAlice();
  });

  it('issues a session for correct credentials', async () => {
    const result = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.user.username).toBe('alice');
      expect(result.value.refreshToken).toContain('.');
    }
  });

  it('is case-insensitive on username', async () => {
    const result = await makeLogin(harness)({ username: 'ALICE', password: 'correct-horse-battery' });
    expect(result.ok).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const result = await makeLogin(harness)({ username: 'alice', password: 'wrong-password-here' });
    expect(result).toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  it('rejects an unknown username', async () => {
    const result = await makeLogin(harness)({ username: 'bob', password: 'anything-at-all-12' });
    expect(result).toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  it('rejects a disabled account even with correct credentials', async () => {
    const userId = await userIdOf(harness);
    await harness.users.updateStatus(userId, 'disabled', harness.clock.now());
    const result = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    expect(result).toEqual({ ok: false, error: 'ACCOUNT_DISABLED' });
  });

  it('locks the account after the configured number of failures', async () => {
    for (let i = 0; i < MAX_LOGIN_FAILURES; i += 1) {
      await makeLogin(harness)({ username: 'alice', password: 'wrong-password-here' });
    }
    const result = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    expect(result).toEqual({ ok: false, error: 'TOO_MANY_ATTEMPTS' });
  });

  it('clears the failure count on a successful login', async () => {
    await makeLogin(harness)({ username: 'alice', password: 'wrong-password-here' });
    await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    const state = await harness.attempts.get('alice');
    expect(state).toBeUndefined();
  });
});
