import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { evaluatePassword, type PasswordRejection, type UserId } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import type { PasswordHasher, RefreshTokenStore, UserRepository } from './ports.js';

export interface PasswordUpdateDeps {
  readonly users: UserRepository;
  readonly hasher: PasswordHasher;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Validates and stores a new password, then revokes every session on the account. */
export const applyNewPassword = async (
  deps: PasswordUpdateDeps,
  account: { readonly id: UserId; readonly username: string },
  newPassword: string,
): Promise<Result<void, PasswordRejection>> => {
  const evaluated = evaluatePassword(newPassword, account.username);
  if (!evaluated.ok) return err(evaluated.error);
  const now = deps.clock.now();
  await deps.users.updatePasswordHash(account.id, await deps.hasher.hash(evaluated.value), now);
  await deps.refreshTokens.revokeAllForUser(account.id, now);
  return ok(undefined);
};
