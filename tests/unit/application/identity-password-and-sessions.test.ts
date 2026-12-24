import {
  makeChangePassword,
  makeLogin,
  makeResetPassword,
  makeRevokeSessions,
} from '@zk-credential/core/src/application/index.js';
import { describe, expect, it } from 'vitest';
import {
  createHarnessWithAlice,
  createIdentityHarness,
  createLoggedInAlice,
  expectRefreshRejected,
  freshAliceHarnessEach,
  loginOrThrow,
  userIdOf,
} from '../../support/identity-harness.js';

describe('makeChangePassword', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  freshAliceHarnessEach((next) => {
    harness = next;
  });

  const changePassword = async (currentPassword: string) =>
    makeChangePassword(harness)({
      userId: await userIdOf(harness),
      currentPassword,
      newPassword: 'another-strong-pw',
    });

  it('changes the password and allows login with the new one', async () => {
    const result = await changePassword('correct-horse-battery');
    expect(result.ok).toBe(true);
    expect(await makeLogin(harness)({ username: 'alice', password: 'another-strong-pw' })).toMatchObject({ ok: true });
  });

  it('rejects a wrong current password', async () => {
    expect(await changePassword('nope-wrong-pass')).toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  it('revokes other sessions on change', async () => {
    const login = await loginOrThrow(harness);
    await changePassword('correct-horse-battery');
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
    expect(await makeResetPassword(createIdentityHarness())({ username: 'nobody', newPassword: 'brand-new-password' })).toEqual({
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
    expect(await makeRevokeSessions(createIdentityHarness())({ username: 'nobody' })).toEqual({
      ok: false,
      error: 'USER_NOT_FOUND',
    });
  });
});
