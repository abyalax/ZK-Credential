import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { normalizeUsername } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import type { RefreshTokenStore, UserCredentials, UserRepository } from './ports.js';

/** Dependencies of admin use cases that change an account and may revoke its sessions. */
export interface AccountAdminDeps {
  readonly users: UserRepository;
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Finds the account for a username, or fails with `notFound`. Shared by the admin identity use cases. */
export const findAccountByUsername = async <E extends string>(
  users: UserRepository,
  username: string,
  notFound: E,
): Promise<Result<UserCredentials, E>> => {
  const existing = await users.findCredentialsByUsername(normalizeUsername(username));
  return existing ? ok(existing) : err(notFound);
};

/** Runs `action` for the account of a username, or fails with `USER_NOT_FOUND`. Shared by the admin identity use cases. */
export const withAccountByUsername = async <T, E extends string>(
  users: UserRepository,
  username: string,
  action: (account: UserCredentials) => Promise<Result<T, E>>,
): Promise<Result<T, E | 'USER_NOT_FOUND'>> => {
  const found = await findAccountByUsername(users, username, 'USER_NOT_FOUND');
  if (!found.ok) return err(found.error);
  return action(found.value);
};
