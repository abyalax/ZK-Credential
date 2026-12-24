import { makeSetUserRole, makeSetUserStatus } from '@zk-credential/core/src/application/index.js';
import { describe, expect, it } from 'vitest';
import {
  type createIdentityHarness,
  expectRefreshRejected,
  freshAliceHarnessEach,
  loginOrThrow,
} from '../../support/identity-harness.js';

describe('makeSetUserRole', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  freshAliceHarnessEach((next) => {
    harness = next;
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
    const login = await loginOrThrow(harness);
    await makeSetUserRole(harness)({ username: 'alice', role: 'issuer' });
    await expectRefreshRejected(harness, login.refreshToken);
  });
});

describe('makeSetUserStatus', () => {
  let harness: ReturnType<typeof createIdentityHarness>;

  freshAliceHarnessEach((next) => {
    harness = next;
  });

  it('disables the account and revokes its sessions', async () => {
    const login = await loginOrThrow(harness);

    const result = await makeSetUserStatus(harness)({ username: 'alice', status: 'disabled' });
    expect(result.ok && result.value.status).toBe('disabled');
    await expectRefreshRejected(harness, login.refreshToken);
  });

  it('re-enabling does not resurrect a session revoked by the earlier disable', async () => {
    const login = await loginOrThrow(harness);
    await makeSetUserStatus(harness)({ username: 'alice', status: 'disabled' });
    await makeSetUserStatus(harness)({ username: 'alice', status: 'active' });
    await expectRefreshRejected(harness, login.refreshToken);
  });

  it('reports an unknown username', async () => {
    expect(await makeSetUserStatus(harness)({ username: 'nobody', status: 'disabled' })).toEqual({
      ok: false,
      error: 'USER_NOT_FOUND',
    });
  });
});
