import { asUserId, evaluateRefresh, type RefreshTokenRecord } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const record = (overrides: Partial<RefreshTokenRecord> = {}): RefreshTokenRecord => ({
  id: 'refresh-1',
  familyId: 'family-1',
  userId: asUserId('user-1'),
  tokenHash: 'hash',
  issuedAt: 1_000,
  expiresAt: 2_000,
  ...overrides,
});

describe('evaluateRefresh', () => {
  it('rotates a fresh, unexpired, unused token', () => {
    expect(evaluateRefresh(record(), 1_500)).toEqual({ kind: 'rotate' });
  });

  it('rejects an unknown token', () => {
    expect(evaluateRefresh(undefined, 1_500)).toEqual({ kind: 'reject', reason: 'REFRESH_UNKNOWN' });
  });

  it('rejects a revoked token even if otherwise fresh', () => {
    expect(evaluateRefresh(record({ revokedAt: 1_200 }), 1_500)).toEqual({ kind: 'reject', reason: 'REFRESH_REVOKED' });
  });

  it('rejects an expired token at the exact expiry instant', () => {
    expect(evaluateRefresh(record(), 2_000)).toEqual({ kind: 'reject', reason: 'REFRESH_EXPIRED' });
  });

  it('flags reuse of an already-used token ahead of expiry or revocation checks', () => {
    expect(evaluateRefresh(record({ usedAt: 1_100 }), 1_500)).toEqual({ kind: 'reuse-detected' });
  });

  it('treats revocation as taking priority over a used token', () => {
    expect(evaluateRefresh(record({ usedAt: 1_100, revokedAt: 1_200 }), 1_500)).toEqual({
      kind: 'reject',
      reason: 'REFRESH_REVOKED',
    });
  });
});
