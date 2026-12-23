import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { evaluatePassword, type PasswordRejection } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import { findAccountByUsername } from './account-lookup.js';
import type { PasswordHasher, RefreshTokenStore, UserRepository } from './ports.js';

export type ResetPasswordError = 'USER_NOT_FOUND' | PasswordRejection;

export interface ResetPasswordDeps {
  readonly users: UserRepository;
  readonly hasher: PasswordHasher;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Admin-initiated reset (CLI `user-reset-password`), distinct from self-service `change-password`: no current password is checked. Revokes every session on the account. */
export const makeResetPassword =
  (deps: ResetPasswordDeps) =>
  async (input: { username: string; newPassword: string }): Promise<Result<void, ResetPasswordError>> => {
    const found = await findAccountByUsername(deps.users, input.username, 'USER_NOT_FOUND');
    if (!found.ok) return err(found.error);
    const existing = found.value;

    const evaluated = evaluatePassword(input.newPassword, existing.user.username);
    if (!evaluated.ok) return err(evaluated.error);

    const now = deps.clock.now();
    await deps.users.updatePasswordHash(existing.user.id, await deps.hasher.hash(evaluated.value), now);
    await deps.refreshTokens.revokeAllForUser(existing.user.id, now);
    return ok(undefined);
  };
