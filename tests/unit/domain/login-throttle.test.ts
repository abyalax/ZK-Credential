import {
  evaluateLoginAttempt,
  LOGIN_FAILURE_WINDOW_MS,
  LOGIN_LOCK_DURATION_MS,
  MAX_LOGIN_FAILURES,
  recordLoginFailure,
} from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

describe('evaluateLoginAttempt', () => {
  it('allows an attempt with no prior state', () => {
    expect(evaluateLoginAttempt(undefined, 0).ok).toBe(true);
  });

  it('allows an attempt once the lock has expired', () => {
    const state = { failures: MAX_LOGIN_FAILURES, firstFailureAt: 0, lockedUntil: 1_000 };
    expect(evaluateLoginAttempt(state, 1_000).ok).toBe(true);
  });

  it('rejects an attempt while locked', () => {
    const state = { failures: MAX_LOGIN_FAILURES, firstFailureAt: 0, lockedUntil: 1_000 };
    expect(evaluateLoginAttempt(state, 999)).toEqual({ ok: false, error: 'LOGIN_LOCKED' });
  });
});

describe('recordLoginFailure', () => {
  it('starts a new window on the first failure', () => {
    expect(recordLoginFailure(undefined, 100)).toEqual({ failures: 1, firstFailureAt: 100 });
  });

  it('accumulates failures within the window', () => {
    const first = recordLoginFailure(undefined, 0);
    const second = recordLoginFailure(first, 1_000);
    expect(second).toEqual({ failures: 2, firstFailureAt: 0 });
  });

  it('locks once the threshold is reached within the window', () => {
    let state = recordLoginFailure(undefined, 0);
    for (let i = 1; i < MAX_LOGIN_FAILURES; i += 1) state = recordLoginFailure(state, i);
    expect(state).toEqual({
      failures: MAX_LOGIN_FAILURES,
      firstFailureAt: 0,
      lockedUntil: MAX_LOGIN_FAILURES - 1 + LOGIN_LOCK_DURATION_MS,
    });
  });

  it('resets the window once it has expired', () => {
    const first = recordLoginFailure(undefined, 0);
    const afterWindow = recordLoginFailure(first, LOGIN_FAILURE_WINDOW_MS + 1);
    expect(afterWindow).toEqual({ failures: 1, firstFailureAt: LOGIN_FAILURE_WINDOW_MS + 1 });
  });
});
