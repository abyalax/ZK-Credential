import { ok, type Result } from '@zk-credential/shared/src/index.js';
import type { User, UserStatus } from '../../domain/index.js';
import { type AccountAdminDeps, withAccountByUsername } from './account-lookup.js';

export type SetUserStatusError = 'USER_NOT_FOUND';

export type SetUserStatusDeps = AccountAdminDeps;

/** Disabling an account revokes its sessions immediately; a still-valid access token would otherwise keep working until it expires. */
export const makeSetUserStatus =
  (deps: SetUserStatusDeps) =>
  async ({ username, status }: { username: string; status: UserStatus }): Promise<Result<User, SetUserStatusError>> =>
    withAccountByUsername(deps.users, username, async (account) => {
      const now = deps.clock.now();
      await deps.users.updateStatus(account.user.id, status, now);
      if (status === 'disabled') await deps.refreshTokens.revokeAllForUser(account.user.id, now);
      return ok({ ...account.user, status, updatedAt: now });
    });
