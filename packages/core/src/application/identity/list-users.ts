import type { User } from '../../domain/index.js';
import type { UserRepository } from './ports.js';

export interface ListUsersDeps {
  readonly users: UserRepository;
}

/** Never returns password hashes; `User` does not carry one. */
export const makeListUsers = (deps: ListUsersDeps) => (): Promise<readonly User[]> => deps.users.list();
