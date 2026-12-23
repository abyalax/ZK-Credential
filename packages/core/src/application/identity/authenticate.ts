import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import { evaluateAccessClaims, type Role, type UserId } from '../../domain/index.js';
import type { Clock } from '../ports/index.js';
import type { AccessTokenCodec } from './ports.js';

export interface Principal {
  readonly userId: UserId;
  readonly role: Role;
  /** Refresh-token family id (`sid` claim); identifies the session, not the user. */
  readonly sessionId: string;
}

export interface AuthenticateDeps {
  readonly tokens: AccessTokenCodec;
  readonly clock: Clock;
}

/** One error for every failure mode (missing, malformed, expired, wrong signature, wrong issuer/audience): the caller only needs to know whether the request is authenticated. */
export const makeAuthenticate =
  (deps: AuthenticateDeps) =>
  async (accessToken: string): Promise<Result<Principal, 'UNAUTHENTICATED'>> => {
    const now = deps.clock.now();
    const verified = await deps.tokens.verify(accessToken, now);
    if (!verified.ok) return err('UNAUTHENTICATED');

    const claims = evaluateAccessClaims(verified.value, now);
    if (!claims.ok) return err('UNAUTHENTICATED');

    return ok({ userId: claims.value.sub, role: claims.value.role, sessionId: claims.value.sid });
  };
