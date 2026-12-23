import type { Result } from '@zk-credential/shared/src/index.js';
import type {
  AccessClaims,
  LoginAttemptState,
  RawAccessClaims,
  RefreshTokenRecord,
  Role,
  User,
  UserId,
  UserStatus,
} from '../../domain/index.js';

export interface UserCredentials {
  readonly user: User;
  readonly passwordHash: string;
}

export interface UserRepository {
  readonly create: (user: User, passwordHash: string) => Promise<void>;
  /** `normalizedUsername` must already be lowercase and trimmed (see `normalizeUsername`). */
  readonly findCredentialsByUsername: (normalizedUsername: string) => Promise<UserCredentials | undefined>;
  readonly findById: (id: UserId) => Promise<User | undefined>;
  readonly updateRole: (id: UserId, role: Role, now: number) => Promise<void>;
  readonly updateStatus: (id: UserId, status: UserStatus, now: number) => Promise<void>;
  readonly updatePasswordHash: (id: UserId, passwordHash: string, now: number) => Promise<void>;
  /** Oldest first; never includes password hashes. */
  readonly list: () => Promise<readonly User[]>;
}

export interface PasswordHasher {
  readonly hash: (password: string) => Promise<string>;
  /**
   * `storedHash` is `undefined` for an unknown username; a dummy verification still runs so an
   * unknown username pays comparable cost to a wrong password (reduces username-enumeration timing).
   */
  readonly verify: (password: string, storedHash: string | undefined) => Promise<boolean>;
}

export interface AccessTokenCodec {
  readonly sign: (claims: AccessClaims) => Promise<string>;
  /** Verifies signature, algorithm, issuer and audience. `now` drives the expiry check, so this stays testable without the system clock. */
  readonly verify: (token: string, now: number) => Promise<Result<RawAccessClaims, 'ACCESS_TOKEN_INVALID'>>;
}

export interface RefreshTokenRecordInput {
  readonly id: string;
  readonly familyId: string;
  readonly userId: UserId;
  readonly tokenHash: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export interface RefreshTokenStore {
  readonly create: (record: RefreshTokenRecordInput) => Promise<void>;
  readonly findById: (id: string) => Promise<RefreshTokenRecord | undefined>;
  readonly markUsed: (id: string, at: number) => Promise<void>;
  readonly revokeFamily: (familyId: string, at: number) => Promise<void>;
  readonly revokeAllForUser: (userId: UserId, at: number) => Promise<void>;
}

export interface LoginAttemptStore {
  readonly get: (key: string) => Promise<LoginAttemptState | undefined>;
  readonly save: (key: string, state: LoginAttemptState) => Promise<void>;
  readonly clear: (key: string) => Promise<void>;
}
