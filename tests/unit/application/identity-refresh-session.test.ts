import { beforeEach, describe, expect, it } from 'vitest';
import { makeCreateUser, makeLogin, makeRefreshSession } from '../../../src/application/index.js';
import { createIdentityHarness } from '../../support/identity-harness.js';

describe('makeRefreshSession', () => {
  let harness: ReturnType<typeof createIdentityHarness>;
  let refreshToken: string;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');
    refreshToken = login.value.refreshToken;
  });

  it('rejects a malformed token', async () => {
    expect(await makeRefreshSession(harness)({ refreshToken: 'not-a-valid-token' })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });

  it('rejects an unknown token id', async () => {
    expect(await makeRefreshSession(harness)({ refreshToken: 'unknown-id.some-secret' })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });

  it('rejects a wrong secret for a real token id', async () => {
    const [id] = refreshToken.split('.');
    expect(await makeRefreshSession(harness)({ refreshToken: `${id}.wrong-secret` })).toEqual({
      ok: false,
      error: 'REFRESH_INVALID',
    });
  });

  it('rejects reuse of an already-rotated token and revokes the whole family', async () => {
    const first = await makeRefreshSession(harness)({ refreshToken });
    expect(first.ok).toBe(true);

    const reuse = await makeRefreshSession(harness)({ refreshToken });
    expect(reuse).toEqual({ ok: false, error: 'REFRESH_INVALID' });

    // The rotated token from `first` must also be dead now, proving the whole family was revoked.
    if (first.ok) {
      const afterRevocation = await makeRefreshSession(harness)({ refreshToken: first.value.refreshToken });
      expect(afterRevocation).toEqual({ ok: false, error: 'REFRESH_INVALID' });
    }
  });

  it('rejects a token belonging to a now-disabled account', async () => {
    const findUser = await harness.users.findCredentialsByUsername('alice');
    if (findUser === undefined) throw new Error('User with Username alice not found');
    await harness.users.updateStatus(findUser.user.id, 'disabled', harness.clock.now());
    expect(await makeRefreshSession(harness)({ refreshToken })).toEqual({ ok: false, error: 'REFRESH_INVALID' });
  });

  it('rejects an expired token', async () => {
    harness.clock.advance(harness.refreshTtlMs + 1);
    expect(await makeRefreshSession(harness)({ refreshToken })).toEqual({ ok: false, error: 'REFRESH_INVALID' });
  });
});

describe('makeRefreshSession', () => {
  let harness: ReturnType<typeof createIdentityHarness>;
  let refreshToken: string;

  beforeEach(async () => {
    harness = createIdentityHarness();
    await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
    const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
    if (!login.ok) throw new Error('setup login failed');
    refreshToken = login.value.refreshToken;
  });

  it('rotates a valid refresh token into a new session', async () => {
    const result = await makeRefreshSession(harness)({ refreshToken });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.refreshToken).not.toBe(refreshToken);
      expect(result.value.user.username).toBe('alice');
    }
  });
});
