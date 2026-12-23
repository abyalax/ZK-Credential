import type { Brand, Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import type { Role } from './role.js';

export type UserId = Brand<string, 'UserId'>;

export const asUserId = (value: string): UserId => value as UserId;

export type UserStatus = 'active' | 'disabled';

export interface User {
  readonly id: UserId;
  /** As provisioned; comparisons and lookups go through `normalizeUsername`. */
  readonly username: string;
  readonly role: Role;
  readonly status: UserStatus;
  /** Epoch milliseconds. */
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** Unvalidated input; `createUser` turns it into a `User`. */
export interface UserDraft {
  readonly id: string;
  readonly username: string;
  readonly role: Role;
  readonly now: number;
}

export type UserError = 'USERNAME_EMPTY' | 'USERNAME_TOO_LONG' | 'USERNAME_INVALID_CHARACTERS';

const USERNAME_MAX_LENGTH = 64;
/** Letters, digits, dot, underscore, hyphen: safe to use as a CLI flag value and a SQLite key. */
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

/** Lowercase, trimmed form used for lookups and uniqueness (mirrors `COLLATE NOCASE` at the database). */
export const normalizeUsername = (username: string): string => username.trim().toLowerCase();

/** Pure validation of a draft. No clock, randomness or I/O: callers supply `id` and `now`. */
export const createUser = (draft: UserDraft): Result<User, UserError> => {
  const username = draft.username.trim();
  if (username.length === 0) return err('USERNAME_EMPTY');
  if (username.length > USERNAME_MAX_LENGTH) return err('USERNAME_TOO_LONG');
  if (!USERNAME_PATTERN.test(username)) return err('USERNAME_INVALID_CHARACTERS');
  return ok({
    id: draft.id as UserId,
    username,
    role: draft.role,
    status: 'active',
    createdAt: draft.now,
    updatedAt: draft.now,
  });
};
