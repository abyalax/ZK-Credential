import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { normalizeUsername, type User, type UserStatus } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import type { RefreshTokenStore, UserRepository } from './ports.js';

export type SetUserStatusError = 'USER_NOT_FOUND';

export interface SetUserStatusDeps {
  readonly users: UserRepository;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Disabling an account revokes its sessions immediately; a still-valid access token would otherwise keep working until it expires. */
export const makeSetUserStatus =
  (deps: SetUserStatusDeps) =>
  async (input: { username: string; status: UserStatus }): Promise<Result<User, SetUserStatusError>> => {
    const existing = await deps.users.findCredentialsByUsername(normalizeUsername(input.username));
    if (!existing) return err('USER_NOT_FOUND');

    const now = deps.clock.now();
    await deps.users.updateStatus(existing.user.id, input.status, now);
    if (input.status === 'disabled') await deps.refreshTokens.revokeAllForUser(existing.user.id, now);
    return ok({ ...existing.user, status: input.status, updatedAt: now });
  };
