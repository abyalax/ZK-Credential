import {
  ACCESS_TOKEN_AUDIENCE,
  ACCESS_TOKEN_ISSUER,
  asUserId,
  buildAccessClaims,
  evaluateAccessClaims,
} from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const userId = asUserId('user-1');

describe('buildAccessClaims', () => {
  it('derives iat and exp from now and the ttl, in epoch seconds', () => {
    const claims = buildAccessClaims({
      userId,
      role: 'holder',
      sessionId: 'session-1',
      tokenId: 'jti-1',
      now: 1_000_000,
      ttlSeconds: 900,
    });
    expect(claims).toEqual({
      iss: ACCESS_TOKEN_ISSUER,
      aud: ACCESS_TOKEN_AUDIENCE,
      sub: userId,
      role: 'holder',
      sid: 'session-1',
      iat: 1_000,
      exp: 1_900,
      jti: 'jti-1',
    });
  });
});

describe('evaluateAccessClaims', () => {
  const claims = buildAccessClaims({
    userId,
    role: 'verifier',
    sessionId: 'session-1',
    tokenId: 'jti-1',
    now: 0,
    ttlSeconds: 900,
  });

  it('accepts well-formed, unexpired claims', () => {
    expect(evaluateAccessClaims(claims, 899_000).ok).toBe(true);
  });

  it('rejects claims at the exact expiry instant', () => {
    expect(evaluateAccessClaims(claims, 900_000)).toEqual({ ok: false, error: 'ACCESS_TOKEN_EXPIRED' });
  });

  it('rejects a wrong issuer', () => {
    expect(evaluateAccessClaims({ ...claims, iss: 'someone-else' }, 0)).toEqual({
      ok: false,
      error: 'ACCESS_TOKEN_ISSUER_MISMATCH',
    });
  });

  it('rejects a wrong audience', () => {
    expect(evaluateAccessClaims({ ...claims, aud: 'someone-else' }, 0)).toEqual({
      ok: false,
      error: 'ACCESS_TOKEN_AUDIENCE_MISMATCH',
    });
  });

  it('rejects a payload with an unknown role', () => {
    expect(evaluateAccessClaims({ ...claims, role: 'superuser' }, 0)).toEqual({ ok: false, error: 'ACCESS_TOKEN_MALFORMED' });
  });

  it('rejects a payload missing required claims', () => {
    const { sid, ...rest } = claims;
    expect(evaluateAccessClaims(rest, 0)).toEqual({ ok: false, error: 'ACCESS_TOKEN_MALFORMED' });
  });
});
