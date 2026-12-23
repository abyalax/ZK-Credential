import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { evaluateRefresh } from '../../domain/index.js';
import type { Clock, Randomness } from '../ports/index.js';
import type { AccessTokenCodec, RefreshTokenStore, UserRepository } from './ports.js';
import { issueSession, type SessionTokens, secretMatchesHash } from './tokens.js';

export type RefreshError = 'REFRESH_INVALID';

export interface RefreshSessionDeps {
  readonly users: UserRepository;
  readonly tokens: AccessTokenCodec;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
  readonly randomness: Randomness;
  readonly accessTtlSeconds: number;
  readonly refreshTtlMs: number;
}

const parseRefreshToken = (token: string) => {
  const separator = token.indexOf('.');
  if (separator <= 0 || separator === token.length - 1) return null;
  return {
    id: token.slice(0, separator),
    secret: token.slice(separator + 1),
  };
};

const validateRefreshToken = async (deps: RefreshSessionDeps, id: string, secret: string, now: number) => {
  const stored = await deps.refreshTokens.findById(id);
  const outcome = evaluateRefresh(stored, now);

  if (outcome.kind === 'reuse-detected') {
    if (stored) await deps.refreshTokens.revokeFamily(stored.familyId, now);
    return null;
  }

  if (outcome.kind !== 'rotate' || !stored) return null;
  if (!secretMatchesHash(secret, stored.tokenHash)) return null;

  return stored;
};

/**
 * Rotates a refresh token: the presented token is single-use. If a token already marked used is
 * presented again, the entire session family is revoked, since that can only happen if the token
 * was copied by someone else before (or racing) the legitimate rotation.
 * All rejection paths return the same `REFRESH_INVALID` error so a client cannot distinguish
 * "unknown", "expired", "revoked" or "reused" from the response alone.
 */
export const makeRefreshSession =
  (deps: RefreshSessionDeps) =>
  async (input: { refreshToken: string }): Promise<Result<SessionTokens, RefreshError>> => {
    const now = deps.clock.now();
    const parsed = parseRefreshToken(input.refreshToken);
    if (!parsed) return err('REFRESH_INVALID');

    const stored = await validateRefreshToken(deps, parsed.id, parsed.secret, now);
    if (!stored) return err('REFRESH_INVALID');

    await deps.refreshTokens.markUsed(stored.id, now);

    const user = await deps.users.findById(stored.userId);
    if (!user || user.status === 'disabled') return err('REFRESH_INVALID');

    return ok(await issueSession(deps, user, stored.familyId));
  };
