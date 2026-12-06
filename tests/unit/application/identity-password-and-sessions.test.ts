import { beforeEach, describe, expect, it } from 'vitest';
import {
  makeChangePassword,
  makeCreateUser,
  makeLogin,
  makeRefreshSession,
  makeResetPassword,
  makeRevokeSessions,
} from '../../../src/application/index.js';
import { createIdentityHarness } from '../../support/identity-harness.js';

describe('makeChangePassword', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
  });

  it('changes the password and allows login with the new one', async () => {
    const findUser = await harness.users.findCredentialsByUsername('alice');
    if (findUser === undefined) throw new Error('User with Username alice not found');
    const result = await makeChangePassword(harness)({
      userId: findUser.user.id,
      currentPassword: 'correct-horse-battery',
      newPassword: 'another-strong-pw',
    });
    expect(result.ok).toBe(true);
    expect(await makeLogin(harness)({ username: 'alice', password: 'another-strong-pw' })).toMatchObject({ ok: true });
  });

  it('rejects a wrong current password', async () => {
    const findUser = await harness.users.findCredentialsByUsername('alice');
    if (findUser === undefined) throw new Error('User with Username alice not found');
    const result = await makeChangePassword(harness)({
      userId: findUser.user.id,
      currentPassword: 'nope-wrong-pass',
      newPassword: 'another-strong-pw',
    });
    expect(result).toEqual({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  it('revokes other sessions on change', async () => {
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');
    const findUser = await harness.users.findCredentialsByUsername('alice');
    if (findUser === undefined) throw new Error('User with Username alice not found');
    await makeChangePassword(harness)({
      userId: findUser.user.id,
      currentPassword: 'correct-horse-battery',
      newPassword: 'another-strong-pw',
    });
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });
});

describe('makeResetPassword', () => {
  it('resets without needing the current password, and revokes sessions', async () => {
    const harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');

    const result = await makeResetPassword(harness)({ username: 'alice', newPassword: 'brand-new-password' });
    expect(result.ok).toBe(true);
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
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
    const harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');

    await makeRevokeSessions(harness)({ username: 'alice' });
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
    expect(await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' })).toMatchObject({ ok: true });
  });

  it('reports an unknown username', async () => {
    const harness = createIdentityHarness();
    expect(await makeRevokeSessions(harness)({ username: 'nobody' })).toEqual({ ok: false, error: 'USER_NOT_FOUND' });
  });
});
