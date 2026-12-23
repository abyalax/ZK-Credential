import { makeCreateUser, makeLogin } from '@zk-credential/core/src/application/index.js';
import {
  createInMemoryLoginAttemptStore,
  createInMemoryRefreshTokenStore,
  createInMemoryUserRepository,
} from '@zk-credential/server/src/infrastructure.js';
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

/** Creates a harness that already contains the holder "alice" with a known password. */
export const createHarnessWithAlice = async () => {
  const harness = createIdentityHarness();
  await makeCreateUser(harness)({ username: 'alice', password: 'correct-horse-battery', role: 'holder' });
  return harness;
};

/** Creates the holder "alice", logs her in, and returns the harness with her refresh token. */
export const createLoggedInAlice = async () => {
  const harness = await createHarnessWithAlice();
  const login = await makeLogin(harness)({ username: 'alice', password: 'correct-horse-battery' });
  if (!login.ok) throw new Error('setup login failed');
  return { harness, refreshToken: login.value.refreshToken };
};
