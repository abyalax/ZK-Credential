import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../http-error.js';

export interface CsrfConfig {
  readonly allowedOrigins: readonly string[];
}

const ALLOWED_SITES = new Set(['same-origin', 'same-site', 'none']);

export const csrfGuard = (cfg: CsrfConfig) => {
  const origins = new Set(cfg.allowedOrigins);

  return (req: Request, _res: Response, next: NextFunction): void => {
    // Safe methods (GET, HEAD, OPTIONS) don't need CSRF protection
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      next();
      return;
    }

    // Validate Origin header when present
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) {
      throw new HttpError(403, 'CSRF_REJECTED');
    }

    // Validate Sec-Fetch-Site when present
    const fetchSite = req.headers['sec-fetch-site'] as string | undefined;
    if (fetchSite && !ALLOWED_SITES.has(fetchSite)) {
      throw new HttpError(403, 'CSRF_REJECTED');
    }

    // Require JSON content type for unsafe methods
    const contentType = req.headers['content-type'];
    if (!contentType?.startsWith('application/json')) {
      throw new HttpError(403, 'CSRF_REJECTED');
    }

    next();
  };
};
