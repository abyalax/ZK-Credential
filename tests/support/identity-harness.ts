import { makeCreateUser, makeLogin, makeRefreshSession } from '@zk-credential/core/src/application/index.js';
import {
  createInMemoryLoginAttemptStore,
  createInMemoryRefreshTokenStore,
  createInMemoryUserRepository,
} from '@zk-credential/server/src/infrastructure.js';
import { beforeEach, expect } from 'vitest';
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

export type IdentityHarness = ReturnType<typeof createIdentityHarness>;

/** Logs the account in and returns its session, throwing when the setup login fails. */
export const loginOrThrow = async (harness: IdentityHarness, username = 'alice', password = 'correct-horse-battery') => {
  const login = await makeLogin(harness)({ username, password });
  if (!login.ok) throw new Error('setup login failed');
  return login.value;
};

/** Returns the id of a stored account, throwing when it does not exist. */
export const userIdOf = async (harness: IdentityHarness, username = 'alice') => {
  const found = await harness.users.findCredentialsByUsername(username);
  if (found === undefined) throw new Error(`User with Username ${username} not found`);
  return found.user.id;
};

/** Asserts that the refresh token no longer yields a session. */
export const expectRefreshRejected = async (harness: IdentityHarness, refreshToken: string): Promise<void> => {
  expect(await makeRefreshSession(harness)({ refreshToken })).toEqual({ ok: false, error: 'REFRESH_INVALID' });
};

/** Creates the holder "alice", logs her in, and returns the harness with her refresh token. */
export const createLoggedInAlice = async () => {
  const harness = await createHarnessWithAlice();
  const login = await loginOrThrow(harness);
  return { harness, refreshToken: login.refreshToken };
};

/** Gives every test in the enclosing describe a fresh harness that already holds "alice", passed to `setHarness`. */
export const freshAliceHarnessEach = (setHarness: (harness: IdentityHarness) => void): void => {
  beforeEach(async () => {
    setHarness(await createHarnessWithAlice());
  });
};

/** Disables the account, which revokes its sessions through the same path the admin use case takes. */
export const disableAccount = async (harness: IdentityHarness, username = 'alice'): Promise<void> => {
  const userId = await userIdOf(harness, username);
  await harness.users.updateStatus(userId, 'disabled', harness.clock.now());
};
