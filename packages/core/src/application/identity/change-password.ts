import { err, type Result } from '@zk-credential/shared/src/index.js';
import { normalizeUsername, type PasswordRejection, type UserId } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import { applyNewPassword } from './password-update.js';
import type { PasswordHasher, RefreshTokenStore, UserRepository } from './ports.js';

export type ChangePasswordError = 'INVALID_CREDENTIALS' | PasswordRejection;

export interface ChangePasswordInput {
  readonly userId: UserId;
  readonly currentPassword: string;
  readonly newPassword: string;
}

export interface ChangePasswordDeps {
  readonly users: UserRepository;
  readonly hasher: PasswordHasher;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Self-service password change. Revokes every other session for the account; the caller's own session is re-issued by the HTTP layer afterward. */
export const makeChangePassword =
  (deps: ChangePasswordDeps) =>
  async (input: ChangePasswordInput): Promise<Result<void, ChangePasswordError>> => {
    const user = await deps.users.findById(input.userId);
    if (!user) return err('INVALID_CREDENTIALS');

    const credentials = await deps.users.findCredentialsByUsername(normalizeUsername(user.username));
    const verified = await deps.hasher.verify(input.currentPassword, credentials?.passwordHash);
    if (!verified) return err('INVALID_CREDENTIALS');

    return applyNewPassword(deps, user, input.newPassword);
  };
