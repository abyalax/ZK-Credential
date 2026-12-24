import { createHash, timingSafeEqual } from 'node:crypto';
import { buildAccessClaims, type Role, type User, type UserId } from '../../domain/index.js';
import type { Clock, Randomness } from '../ports/index.js';
import type { AccessTokenCodec, RefreshTokenStore } from './ports.js';

export const hashSecret = (secret: string): string => createHash('sha256').update(secret).digest('hex');

/** Constant-time comparison of two hex digests. Mismatched lengths short-circuit to `false` without throwing. */
export const secretMatchesHash = (secret: string, storedHash: string): boolean => {
  const candidate = Buffer.from(hashSecret(secret), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
};

/** Dependencies of every use case that starts a session: login and refresh. */
export interface SessionDeps {
  readonly tokens: AccessTokenCodec;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
  readonly randomness: Randomness;
  readonly accessTtlSeconds: number;
  readonly refreshTtlMs: number;
}

export interface SessionPrincipal {
  readonly id: UserId;
  readonly username: string;
  readonly role: Role;
}

export interface SessionTokens {
  readonly user: SessionPrincipal;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessTtlSeconds: number;
  readonly refreshTtlMs: number;
}

export interface IssueSessionDeps {
  readonly tokens: AccessTokenCodec;
  readonly refreshTokens: RefreshTokenStore;
  readonly randomness: Randomness;
  readonly clock: Clock;
  readonly accessTtlSeconds: number;
  readonly refreshTtlMs: number;
}

/**
 * Mints a new access token and rotates in a new refresh-token record.
 * `familyId` is reused across rotations of the same session; omitted on a fresh login, where a new one is generated.
 */
export const issueSession = async (deps: IssueSessionDeps, user: User, familyId?: string): Promise<SessionTokens> => {
  const now = deps.clock.now();
  const sessionId = familyId ?? deps.randomness.hex(16);
  const claims = buildAccessClaims({
    userId: user.id,
    role: user.role,
    sessionId,
    tokenId: deps.randomness.hex(16),
    now,
    ttlSeconds: deps.accessTtlSeconds,
  });
  const accessToken = await deps.tokens.sign(claims);

  const refreshId = deps.randomness.hex(16);
  const secret = deps.randomness.hex(32);
  await deps.refreshTokens.create({
    id: refreshId,
    familyId: sessionId,
    userId: user.id,
    tokenHash: hashSecret(secret),
    issuedAt: now,
    expiresAt: now + deps.refreshTtlMs,
  });

  return {
    user: { id: user.id, username: user.username, role: user.role },
    accessToken,
    refreshToken: `${refreshId}.${secret}`,
    accessTtlSeconds: deps.accessTtlSeconds,
    refreshTtlMs: deps.refreshTtlMs,
  };
};
