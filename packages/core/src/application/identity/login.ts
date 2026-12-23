import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { evaluateLoginAttempt, normalizeUsername, recordLoginFailure } from '../../domain/index.js';
import type { Clock, Randomness } from '../ports/index.js';
import type { AccessTokenCodec, LoginAttemptStore, PasswordHasher, RefreshTokenStore, UserRepository } from './ports.js';
import { issueSession, type SessionTokens } from './tokens.js';

export type LoginError = 'INVALID_CREDENTIALS' | 'TOO_MANY_ATTEMPTS' | 'ACCOUNT_DISABLED';

export interface LoginInput {
  readonly username: string;
  readonly password: string;
}

export interface LoginDeps {
  readonly users: UserRepository;
  readonly hasher: PasswordHasher;
  readonly attempts: LoginAttemptStore;
  readonly tokens: AccessTokenCodec;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
  readonly randomness: Randomness;
  readonly accessTtlSeconds: number;
  readonly refreshTtlMs: number;
}

/**
 * Verifies credentials and, on success, starts a brand-new session (fresh refresh-token family).
 * Throttling is keyed by normalized username, not by client IP: this build has no reverse proxy in
 * front of it to supply a trustworthy IP (`docs/architecture/authentication.md`).
 */
export const makeLogin =
  (deps: LoginDeps) =>
  async (input: LoginInput): Promise<Result<SessionTokens, LoginError>> => {
    const now = deps.clock.now();
    const key = normalizeUsername(input.username);

    const attemptState = await deps.attempts.get(key);
    if (!evaluateLoginAttempt(attemptState, now).ok) return err('TOO_MANY_ATTEMPTS');

    const credentials = await deps.users.findCredentialsByUsername(key);
    const verified = await deps.hasher.verify(input.password, credentials?.passwordHash);
    if (!(credentials && verified)) {
      await deps.attempts.save(key, recordLoginFailure(attemptState, now));
      return err('INVALID_CREDENTIALS');
    }
    if (credentials.user.status === 'disabled') return err('ACCOUNT_DISABLED');

    await deps.attempts.clear(key);
    return ok(await issueSession(deps, credentials.user));
  };
