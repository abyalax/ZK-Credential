import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import {
  createUser,
  evaluatePassword,
  normalizeUsername,
  type PasswordRejection,
  type Role,
  type User,
  type UserError,
} from '../../domain/index.js';
import type { Clock, Randomness } from '../ports/index.js';
import type { PasswordHasher, UserRepository } from './ports.js';

export type CreateUserError = UserError | PasswordRejection | 'USERNAME_TAKEN';

export interface CreateUserInput {
  readonly username: string;
  readonly password: string;
  readonly role: Role;
}

export interface CreateUserDeps {
  readonly users: UserRepository;
  readonly hasher: PasswordHasher;
  readonly clock: Clock;
  readonly randomness: Randomness;
}

/** Provisions a new account (CLI `user-create` only; there is no public self-registration). */
export const makeCreateUser =
  (deps: CreateUserDeps) =>
  async (input: CreateUserInput): Promise<Result<User, CreateUserError>> => {
    const now = deps.clock.now();
    const draft = createUser({ id: deps.randomness.hex(16), username: input.username, role: input.role, now });
    if (!draft.ok) return err(draft.error);

    const evaluated = evaluatePassword(input.password, draft.value.username);
    if (!evaluated.ok) return err(evaluated.error);

    const existing = await deps.users.findCredentialsByUsername(normalizeUsername(draft.value.username));
    if (existing) return err('USERNAME_TAKEN');

    await deps.users.create(draft.value, await deps.hasher.hash(evaluated.value));
    return ok(draft.value);
  };
