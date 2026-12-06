import type { NextFunction, Request, Response } from 'express';
import { can, type Permission, type Role } from '../../../domain/index.js';
import { HttpError } from '../http-error.js';

export const requirePermission = (permission: Permission) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.principal) {
      throw new HttpError(401, 'UNAUTHENTICATED');
    }

    const role = req.principal.role as Role;
    if (!can(role, permission)) {
      throw new HttpError(403, 'FORBIDDEN');
    }

    next();
  };
};
