import { beforeEach, describe, expect, it } from 'vitest';
import {
  makeCreateUser,
  makeLogin,
  makeRefreshSession,
  makeSetUserRole,
  makeSetUserStatus,
} from '../../../src/application/index.js';
import { createIdentityHarness } from '../../support/identity-harness.js';

describe('makeSetUserRole', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
  });

  it('changes the role', async () => {
    const result = await makeSetUserRole(harness)({ username: 'alice', role: 'issuer' });
    expect(result.ok && result.value.role).toBe('issuer');
  });

  it('reports an unknown username', async () => {
    expect(await makeSetUserRole(harness)({ username: 'nobody', role: 'issuer' })).toEqual({
      ok: false,
      error: 'USER_NOT_FOUND',
    });
  });

  it('revokes existing sessions so a stale token cannot keep the old role', async () => {
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');
    await makeSetUserRole(harness)({ username: 'alice', role: 'issuer' });
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });
});

describe('makeSetUserStatus', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
  });

  it('disables the account and revokes its sessions', async () => {
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');

    const result = await makeSetUserStatus(harness)({ username: 'alice', status: 'disabled' });
    expect(result.ok && result.value.status).toBe('disabled');
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });

  it('re-enabling does not resurrect a session revoked by the earlier disable', async () => {
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');
    await makeSetUserStatus(harness)({ username: 'alice', status: 'disabled' });
    await makeSetUserStatus(harness)({ username: 'alice', status: 'active' });
    expect(await makeRefreshSession(harness)({ refreshToken: login.value.refreshToken })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });

  it('reports an unknown username', async () => {
    expect(await makeSetUserStatus(harness)({ username: 'nobody', status: 'disabled' })).toEqual({
      ok: false,
      error: 'USER_NOT_FOUND',
    });
  });
});
