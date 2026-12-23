import type { NextFunction, Request, Response } from 'express';
import type { IdentityContainer } from '../../composition/index.js';
import { HttpError } from '../http-error.js';
import { readAccessCookie } from './cookies.js';

export interface Principal {
  readonly userId: string;
  readonly role: string;
  readonly sessionId: string;
}

export const authenticate = (identity: IdentityContainer) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = readAccessCookie(req);
    if (!token) {
      throw new HttpError(401, 'UNAUTHENTICATED');
    }

    const result = await identity.authenticate(token);
    if (!result.ok) {
      throw new HttpError(401, 'UNAUTHENTICATED');
    }

    req.principal = {
      userId: result.value.userId,
      role: result.value.role,
      sessionId: result.value.sessionId,
    };

    next();
  };
};

declare module 'express' {
  interface Request {
    principal?: Principal;
  }
}
