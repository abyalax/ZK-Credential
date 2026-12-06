import {
  createInMemoryLoginAttemptStore,
  createInMemoryRefreshTokenStore,
  createInMemoryUserRepository,
} from '../../src/infrastructure/index.js';
import { createFakeAccessTokenCodec, createFakeClock, createFakePasswordHasher, createFakeRandomness } from './fakes.js';

/** Shared dependency bundle for identity use-case tests: in-memory stores plus fakes, no real crypto or SQLite. */
export const createIdentityHarness = () => ({
  users: createInMemoryUserRepository(),
  refreshTokens: createInMemoryRefreshTokenStore(),
  attempts: createInMemoryLoginAttemptStore(),
  hasher: createFakePasswordHasher(),
  tokens: createFakeAccessTokenCodec(),
  clock: createFakeClock(),
  randomness: createFakeRandomness(),
  accessTtlSeconds: 900,
  refreshTtlMs: 7 * 24 * 60 * 60 * 1000,
});
