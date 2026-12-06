import type { UserId } from './user.js';

export interface RefreshTokenRecord {
  readonly id: string;
  readonly familyId: string;
  readonly userId: UserId;
  /** SHA-256 hash of the opaque secret; the plain secret is never stored. */
  readonly tokenHash: string;
  /** Epoch milliseconds. */
  readonly issuedAt: number;
  readonly expiresAt: number;
  readonly usedAt?: number;
  readonly revokedAt?: number;
}

export type RefreshOutcome =
  | { readonly kind: 'rotate' }
  | { readonly kind: 'reject'; readonly reason: 'REFRESH_UNKNOWN' | 'REFRESH_EXPIRED' | 'REFRESH_REVOKED' }
  /** The presented token was already marked used: treated as a possible theft signal; the caller revokes the whole family. */
  | { readonly kind: 'reuse-detected' };

/**
 * Pure refresh-session transition rules. Does not compare the presented secret's hash against
 * `tokenHash` — that happens in the application layer once `rotate` is returned, so a wrong secret
 * for a right-looking id cannot rotate a session it does not own.
 */
export const evaluateRefresh = (stored: RefreshTokenRecord | undefined, now: number): RefreshOutcome => {
  if (!stored) return { kind: 'reject', reason: 'REFRESH_UNKNOWN' };
  if (stored.revokedAt !== undefined) return { kind: 'reject', reason: 'REFRESH_REVOKED' };
  if (stored.usedAt !== undefined) return { kind: 'reuse-detected' };
  if (now >= stored.expiresAt) return { kind: 'reject', reason: 'REFRESH_EXPIRED' };
  return { kind: 'rotate' };
};
