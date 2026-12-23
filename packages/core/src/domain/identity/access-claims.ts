import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import type { Role } from './role.js';
import { isRole } from './role.js';
import type { UserId } from './user.js';
import { asUserId } from './user.js';

export const ACCESS_TOKEN_ISSUER = 'zk-credential';
export const ACCESS_TOKEN_AUDIENCE = 'zk-credential-api';

export interface AccessClaims {
  readonly iss: typeof ACCESS_TOKEN_ISSUER;
  readonly aud: typeof ACCESS_TOKEN_AUDIENCE;
  readonly sub: UserId;
  readonly role: Role;
  /** Refresh-token family id; ties the access token to its session. */
  readonly sid: string;
  /** Epoch seconds. */
  readonly iat: number;
  /** Epoch seconds. */
  readonly exp: number;
  readonly jti: string;
}

export interface BuildAccessClaimsParams {
  readonly userId: UserId;
  readonly role: Role;
  readonly sessionId: string;
  readonly tokenId: string;
  /** Epoch milliseconds. */
  readonly now: number;
  readonly ttlSeconds: number;
}

export const buildAccessClaims = ({
  userId,
  role,
  sessionId,
  tokenId,
  now,
  ttlSeconds,
}: BuildAccessClaimsParams): AccessClaims => {
  const iat = Math.floor(now / 1000);
  return {
    iss: ACCESS_TOKEN_ISSUER,
    aud: ACCESS_TOKEN_AUDIENCE,
    sub: userId,
    role,
    sid: sessionId,
    iat,
    exp: iat + ttlSeconds,
    jti: tokenId,
  };
};

export type AccessClaimsRejection =
  | 'ACCESS_TOKEN_EXPIRED'
  | 'ACCESS_TOKEN_ISSUER_MISMATCH'
  | 'ACCESS_TOKEN_AUDIENCE_MISMATCH'
  | 'ACCESS_TOKEN_MALFORMED';

/** Shape decoded from a verified JWT payload, before semantic validation. Fields are unknown until checked. */
export interface RawAccessClaims {
  readonly iss?: unknown;
  readonly aud?: unknown;
  readonly sub?: unknown;
  readonly role?: unknown;
  readonly sid?: unknown;
  readonly iat?: unknown;
  readonly exp?: unknown;
  readonly jti?: unknown;
}

/**
 * Semantic validation on top of whatever the `AccessTokenCodec` already verified cryptographically
 * (signature, algorithm). Expiration is checked against an injected `now`, not the system clock, so
 * this stays a pure, deterministically testable function.
 */
export const evaluateAccessClaims = (claims: RawAccessClaims, now: number): Result<AccessClaims, AccessClaimsRejection> => {
  if (claims.iss !== ACCESS_TOKEN_ISSUER) return err('ACCESS_TOKEN_ISSUER_MISMATCH');
  if (claims.aud !== ACCESS_TOKEN_AUDIENCE) return err('ACCESS_TOKEN_AUDIENCE_MISMATCH');
  if (
    typeof claims.sub !== 'string' ||
    typeof claims.role !== 'string' ||
    !isRole(claims.role) ||
    typeof claims.sid !== 'string' ||
    typeof claims.jti !== 'string' ||
    typeof claims.iat !== 'number' ||
    typeof claims.exp !== 'number'
  ) {
    return err('ACCESS_TOKEN_MALFORMED');
  }
  if (Math.floor(now / 1000) >= claims.exp) return err('ACCESS_TOKEN_EXPIRED');
  return ok({
    iss: ACCESS_TOKEN_ISSUER,
    aud: ACCESS_TOKEN_AUDIENCE,
    sub: asUserId(claims.sub),
    role: claims.role,
    sid: claims.sid,
    iat: claims.iat,
    exp: claims.exp,
    jti: claims.jti,
  });
};
