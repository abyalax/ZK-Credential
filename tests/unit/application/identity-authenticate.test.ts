import { makeAuthenticate, makeCreateUser, makeLogout } from '@zk-credential/core/src/application/index.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createHarnessWithAlice,
  createIdentityHarness,
  expectRefreshRejected,
  loginOrThrow,
} from '../../support/identity-harness.js';

describe('makeAuthenticate', () => {
  let harness: ReturnType<typeof createIdentityHarness>;
  let accessToken: string;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'verifier' });
    const login = await loginOrThrow(harness);
    accessToken = login.accessToken;
  });

  it('resolves a valid access token to a principal', async () => {
    const result = await makeAuthenticate(harness)(accessToken);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.role).toBe('verifier');
  });

  it('rejects a garbage token', async () => {
    expect(await makeAuthenticate(harness)('not-a-token')).toEqual({ ok: false, error: 'UNAUTHENTICATED' });
  });

  it('rejects an expired token', async () => {
    harness.clock.advance(harness.accessTtlSeconds * 1_000 + 1);
    expect(await makeAuthenticate(harness)(accessToken)).toEqual({ ok: false, error: 'UNAUTHENTICATED' });
  });
});

describe('makeLogout', () => {
  let harness: ReturnType<typeof createIdentityHarness>;
  let refreshToken: string;

  beforeEach(async () => {
    harness = await createHarnessWithAlice();
    const login = await loginOrThrow(harness);
    refreshToken = login.refreshToken;
  });

  it('revokes the session so the refresh token can no longer be used', async () => {
    await makeLogout(harness)({ refreshToken });
    await expectRefreshRejected(harness, refreshToken);
  });

  it('is idempotent for a missing token', async () => {
    await expect(makeLogout(harness)({ refreshToken: undefined })).resolves.toBeUndefined();
  });

  it('is idempotent for an already-revoked token', async () => {
    await makeLogout(harness)({ refreshToken });
    await expect(makeLogout(harness)({ refreshToken })).resolves.toBeUndefined();
  });
});
