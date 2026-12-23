import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordRejection = 'PASSWORD_TOO_SHORT' | 'PASSWORD_TOO_LONG' | 'PASSWORD_EQUALS_USERNAME';

/**
 * Length-first policy (NIST SP 800-63B direction): no mandatory character-class composition.
 * Pure; hashing happens behind `PasswordHasher` in the infrastructure layer.
 */
export const evaluatePassword = (password: string, username: string): Result<string, PasswordRejection> => {
  if (password.length < PASSWORD_MIN_LENGTH) return err('PASSWORD_TOO_SHORT');
  if (password.length > PASSWORD_MAX_LENGTH) return err('PASSWORD_TOO_LONG');
  if (password === username) return err('PASSWORD_EQUALS_USERNAME');
  return ok(password);
};
