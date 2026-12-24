import type { Result } from '@zk-credential/shared/src/index.js';
import type { PasswordRejection } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import { withAccountByUsername } from './account-lookup.js';
import { applyNewPassword } from './password-update.js';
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
  async (input: { username: string; newPassword: string }): Promise<Result<void, ResetPasswordError>> =>
    withAccountByUsername(deps.users, input.username, (existing) => applyNewPassword(deps, existing.user, input.newPassword));
