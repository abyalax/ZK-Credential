import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import type { Role, User } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import { findAccountByUsername } from './account-lookup.js';
import type { RefreshTokenStore, UserRepository } from './ports.js';

export type SetUserRoleError = 'USER_NOT_FOUND';

export interface SetUserRoleDeps {
  readonly users: UserRepository;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Changing a role revokes every existing session for the account: a stale access token would otherwise keep granting the old role's permissions for up to its remaining TTL. */
export const makeSetUserRole =
  (deps: SetUserRoleDeps) =>
  async (input: { username: string; role: Role }): Promise<Result<User, SetUserRoleError>> => {
    const found = await findAccountByUsername(deps.users, input.username, 'USER_NOT_FOUND');
    if (!found.ok) return err(found.error);
    const existing = found.value;

    const now = deps.clock.now();
    await deps.users.updateRole(existing.user.id, input.role, now);
    await deps.refreshTokens.revokeAllForUser(existing.user.id, now);
    return ok({ ...existing.user, role: input.role, updatedAt: now });
  };
