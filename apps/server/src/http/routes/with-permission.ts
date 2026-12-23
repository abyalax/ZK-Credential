import type { Permission } from '@zk-credential/core/src/domain/index.js';
import type { NextFunction, Request, Response } from 'express';
import { requirePermission } from '../identity/index.js';
import type { HttpServices } from '../services.js';

/** Enforces `permission` when identity is enabled; otherwise passes the request through. */
export const withPermission =
  (services: HttpServices, permission: Permission) => (req: Request, res: Response, next: NextFunction) => {
    if (services.identity) return requirePermission(permission)(req, res, next);
    next();
  };
