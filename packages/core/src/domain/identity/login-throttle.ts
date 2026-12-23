import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';

export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCK_DURATION_MS = 15 * 60 * 1000;

export interface LoginAttemptState {
  readonly failures: number;
  /** Epoch milliseconds of the first failure in the current window. */
  readonly firstFailureAt: number;
  readonly lockedUntil?: number;
}

export type LoginThrottleRejection = 'LOGIN_LOCKED';

/** Pure: is this key currently allowed to attempt a login? Unknown usernames are tracked too, so repeated guesses cannot be used to discover accounts for free. */
export const evaluateLoginAttempt = (state: LoginAttemptState | undefined, now: number): Result<true, LoginThrottleRejection> =>
  state?.lockedUntil !== undefined && now < state.lockedUntil ? err('LOGIN_LOCKED') : ok(true);

/** Records a failed attempt. The window resets if it has expired; locks once the threshold is reached within it. */
export const recordLoginFailure = (state: LoginAttemptState | undefined, now: number): LoginAttemptState => {
  const withinWindow = state !== undefined && now - state.firstFailureAt < LOGIN_FAILURE_WINDOW_MS;
  const firstFailureAt = withinWindow ? state.firstFailureAt : now;
  const failures = (withinWindow ? state.failures : 0) + 1;
  const lockedUntil = failures >= MAX_LOGIN_FAILURES ? now + LOGIN_LOCK_DURATION_MS : undefined;
  return { failures, firstFailureAt, ...(lockedUntil !== undefined ? { lockedUntil } : {}) };
};
