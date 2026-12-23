import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { normalizeUsername } from '../../domain/index.js';
import type { UserCredentials, UserRepository } from './ports.js';

/** Finds the account for a username, or fails with `notFound`. Shared by the admin identity use cases. */
export const findAccountByUsername = async <E extends string>(
  users: UserRepository,
  username: string,
  notFound: E,
): Promise<Result<UserCredentials, E>> => {
  const existing = await users.findCredentialsByUsername(normalizeUsername(username));
  return existing ? ok(existing) : err(notFound);
};
