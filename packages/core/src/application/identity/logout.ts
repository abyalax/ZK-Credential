import type { Clock } from '../ports/index.js';
import type { RefreshTokenStore } from './ports.js';

export interface LogoutDeps {
  readonly refreshTokens: RefreshTokenStore;
  readonly clock: Clock;
}

/** Idempotent: a missing, malformed or already-revoked token is not an error, so logout always succeeds. */
export const makeLogout =
  (deps: LogoutDeps) =>
  async (input: { refreshToken: string | undefined }): Promise<void> => {
    const separator = input.refreshToken?.indexOf('.') ?? -1;
    if (separator <= 0) return;
    const id = input.refreshToken?.slice(0, separator) ?? '';
    const stored = await deps.refreshTokens.findById(id);
    if (stored) await deps.refreshTokens.revokeFamily(stored.familyId, deps.clock.now());
  };
