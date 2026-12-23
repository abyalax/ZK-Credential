import type { Clock, Randomness } from '@zk-credential/core/src/application/index.js';
import {
  makeAuthenticate,
  makeChangePassword,
  makeCreateUser,
  makeListUsers,
  makeLogin,
  makeLogout,
  makeRefreshSession,
  makeResetPassword,
  makeRevokeSessions,
  makeSetUserRole,
  makeSetUserStatus,
} from '@zk-credential/core/src/application/index.js';
import {
  createJoseAccessTokenCodec,
  createScryptPasswordHasher,
  createSqliteLoginAttemptStore,
  createSqliteRefreshTokenStore,
  createSqliteUserRepository,
  cryptoRandomness,
  openIdentityDatabase,
  systemClock,
} from '../infrastructure.js';
import type { IdentityConfig } from './config.js';

export interface IdentityContainerOverrides {
  readonly clock?: Clock;
  readonly randomness?: Randomness;
}

const createIdentityAdapters = (
  db: ReturnType<typeof openIdentityDatabase>,
  config: IdentityConfig,
  overrides: IdentityContainerOverrides,
) => {
  const users = createSqliteUserRepository(db);
  const refreshTokens = createSqliteRefreshTokenStore(db);
  const attempts = createSqliteLoginAttemptStore(db);
  const hasher = createScryptPasswordHasher();
  const tokens = createJoseAccessTokenCodec(config.jwtSecret);
  const clock = overrides.clock ?? systemClock;
  const randomness = overrides.randomness ?? cryptoRandomness;
  return { users, refreshTokens, attempts, hasher, tokens, clock, randomness };
};

interface IdentityAdapters {
  users: ReturnType<typeof createSqliteUserRepository>;
  refreshTokens: ReturnType<typeof createSqliteRefreshTokenStore>;
  attempts: ReturnType<typeof createSqliteLoginAttemptStore>;
  hasher: ReturnType<typeof createScryptPasswordHasher>;
  tokens: ReturnType<typeof createJoseAccessTokenCodec>;
  clock: Clock;
  randomness: Randomness;
}

const wireIdentityUseCases = (adapters: IdentityAdapters, config: IdentityConfig) => {
  const { users, refreshTokens, attempts, hasher, tokens, clock, randomness } = adapters;
  const ttlConfig = {
    accessTtlSeconds: config.accessTtlSeconds,
    refreshTtlMs: config.refreshTtlDays * 24 * 60 * 60 * 1000,
  };

  return {
    login: makeLogin({ users, hasher, tokens, refreshTokens, attempts, clock, randomness, ...ttlConfig }),
    refreshSession: makeRefreshSession({ users, tokens, refreshTokens, clock, randomness, ...ttlConfig }),
    logout: makeLogout({ refreshTokens, clock }),
    authenticate: makeAuthenticate({ tokens, clock }),
    changePassword: makeChangePassword({ users, hasher, refreshTokens, clock }),
    createUser: makeCreateUser({ users, hasher, clock, randomness }),
    setUserRole: makeSetUserRole({ users, refreshTokens, clock }),
    setUserStatus: makeSetUserStatus({ users, refreshTokens, clock }),
    resetPassword: makeResetPassword({ users, hasher, refreshTokens, clock }),
    revokeSessions: makeRevokeSessions({ users, refreshTokens, clock }),
    listUsers: makeListUsers({ users }),
  };
};

/**
 * Lightweight identity container: opens SQLite only when the `auth` feature flag is enabled.
 * This is separate from the main `createContainer` to avoid initializing the chain client and
 * snarkjs worker for identity-only CLI commands.
 */
export const createIdentityContainer = (config: IdentityConfig, overrides: IdentityContainerOverrides = {}) => {
  const db = openIdentityDatabase();
  const adapters = createIdentityAdapters(db, config, overrides);
  const useCases = wireIdentityUseCases(adapters, config);

  return {
    ...useCases,
    clock: adapters.clock,
    close: () => db.close(),
  };
};

export type IdentityContainer = ReturnType<typeof createIdentityContainer>;
