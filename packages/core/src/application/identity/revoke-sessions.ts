import { ok, type Result } from '@zk-credential/shared/src/index.js';
import type { Clock } from '../ports/index.js';
import { withAccountByUsername } from './account-lookup.js';
import type { RefreshTokenStore, UserRepository } from './ports.js';

export type RevokeSessionsError = 'USER_NOT_FOUND';

export interface RevokeSessionsDeps {
  readonly users: UserRepository;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Revokes every refresh-token family for the account (CLI `session-revoke`), without disabling the account itself. */
export const makeRevokeSessions =
  (deps: RevokeSessionsDeps) =>
  async (input: { username: string }): Promise<Result<void, RevokeSessionsError>> =>
    withAccountByUsername(deps.users, input.username, async (existing) => {
      await deps.refreshTokens.revokeAllForUser(existing.user.id, deps.clock.now());
      return ok(undefined);
    });
