import { evaluatePassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

describe('evaluatePassword', () => {
  it('accepts a password at the minimum length', () => {
    const password = 'a'.repeat(PASSWORD_MIN_LENGTH);
    expect(evaluatePassword(password, 'alice')).toEqual({ ok: true, value: password });
  });

  it('rejects a password shorter than the minimum', () => {
    expect(evaluatePassword('a'.repeat(PASSWORD_MIN_LENGTH - 1), 'alice')).toEqual({ ok: false, error: 'PASSWORD_TOO_SHORT' });
  });

  it('accepts a password at the maximum length', () => {
    const password = 'a'.repeat(PASSWORD_MAX_LENGTH);
    expect(evaluatePassword(password, 'alice').ok).toBe(true);
  });

  it('rejects a password longer than the maximum', () => {
    expect(evaluatePassword('a'.repeat(PASSWORD_MAX_LENGTH + 1), 'alice')).toEqual({ ok: false, error: 'PASSWORD_TOO_LONG' });
  });

  it('rejects a password equal to the username', () => {
    expect(evaluatePassword('same-value-12', 'same-value-12')).toEqual({ ok: false, error: 'PASSWORD_EQUALS_USERNAME' });
  });

  it('does not require character-class composition', () => {
    expect(evaluatePassword('all lowercase letters', 'alice').ok).toBe(true);
  });
});
