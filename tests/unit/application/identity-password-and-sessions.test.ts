import {
  makeChangePassword,
  makeLogin,
  makeResetPassword,
  makeRevokeSessions,
} from '@zk-credential/core/src/application/index.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createHarnessWithAlice,
  createIdentityHarness,
  createLoggedInAlice,
  expectRefreshRejected,
  loginOrThrow,
  userIdOf,
} from '../../support/identity-harness.js';

describe('makeChangePassword', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  beforeEach(async () => {
    harness = await createHarnessWithAlice();
  });

  it('changes the password and allows login with the new one', async () => {
    const userId = await userIdOf(harness);
    const result = await makeChangePassword(harness)({
      userId: userId,
      currentPassword: 'correct-horse-battery',
      newPassword: 'another-strong-pw',
    });
    expect(result.ok).toBe(true);
    expect(await makeLogin(harness)({ username: 'alice', password: 'another-strong-pw' })).toMatchObject({ ok: true });
  });

  it('rejects a wrong current password', async () => {
    const userId = await userIdOf(harness);
    const result = await makeChangePassword(harness)({
      userId: userId,
      currentPassword: 'nope-wrong-pass',
      newPassword: 'another-strong-pw',
    });
    expect(result).toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  it('revokes other sessions on change', async () => {
    const login = await loginOrThrow(harness);
    const userId = await userIdOf(harness);
    await makeChangePassword(harness)({
      userId: userId,
      currentPassword: 'correct-horse-battery',
      newPassword: 'another-strong-pw',
    });
    await expectRefreshRejected(harness, login.refreshToken);
  });
});

describe('makeResetPassword', () => {
  it('resets without needing the current password, and revokes sessions', async () => {
    const { harness, refreshToken } = await createLoggedInAlice();

    const result = await makeResetPassword(harness)({ username: 'alice', newPassword: 'brand-new-password' });
    expect(result.ok).toBe(true);
    await expectRefreshRejected(harness, refreshToken);
    expect(await makeLogin(harness)({ username: 'alice', password: 'brand-new-password' })).toMatchObject({ ok: true });
  });

  it('reports an unknown username', async () => {
    const harness = createIdentityHarness();
    expect(await makeResetPassword(harness)({ username: 'nobody', newPassword: 'brand-new-password' })).toEqual({
      ok: false,
      error: 'USER_NOT_FOUND',
    });
  });
});

describe('makeRevokeSessions', () => {
  it('revokes every session without disabling the account', async () => {
    const harness = await createHarnessWithAlice();
    const login = await loginOrThrow(harness);

    await makeRevokeSessions(harness)({ username: 'alice' });
    await expectRefreshRejected(harness, login.refreshToken);
    expect(await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' })).toMatchObject({ ok: true });
  });

  it('reports an unknown username', async () => {
    const harness = createIdentityHarness();
    expect(await makeRevokeSessions(harness)({ username: 'nobody' })).toEqual({ ok: false, error: 'USER_NOT_FOUND' });
  });
});
