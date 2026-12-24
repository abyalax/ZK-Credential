import { asUserId } from '@zk-credential/core/src/domain/index.js';
import type { Request, Response } from 'express';
import { Router } from 'express';
import type { IdentityContainer } from '../../composition/index.js';
import { HttpError } from '../http-error.js';
import type { HttpServices } from '../services.js';
import type { CookieConfig, CsrfConfig } from './index.js';
import {
  authenticate,
  clearAccessCookie,
  clearRefreshCookie,
  readRefreshCookie,
  setAccessCookie,
  setRefreshCookie,
} from './index.js';

export interface AuthServices extends HttpServices {
  readonly identity: IdentityContainer;
}

type SessionPayload = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; username: string; role: string };
};

// Sets the access and refresh cookies, then returns the public user profile.
const respondWithSession = (res: Response, cookieConfig: CookieConfig, session: SessionPayload) => {
  const { accessToken, refreshToken, user } = session;
  setAccessCookie(res, accessToken, cookieConfig);
  setRefreshCookie(res, refreshToken, cookieConfig);
  res.json({
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
    },
  });
};

const handleLogin = (services: AuthServices, cookieConfig: CookieConfig) => async (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!(username && password)) {
    throw new HttpError(400, 'INVALID_REQUEST');
  }

  const result = await services.identity.login({ username, password });
  if (!result.ok) {
    if (result.error === 'TOO_MANY_ATTEMPTS') {
      res.setHeader('Retry-After', '900');
      throw new HttpError(429, 'TOO_MANY_ATTEMPTS');
    }
    if (result.error === 'ACCOUNT_DISABLED') {
      throw new HttpError(403, 'ACCOUNT_DISABLED');
    }
    throw new HttpError(401, 'INVALID_CREDENTIALS');
  }

  respondWithSession(res, cookieConfig, result.value);
};

/** Removes both the access and the refresh cookie from the response. */
const clearSessionCookies = (res: Response, cookieConfig: CookieConfig): void => {
  clearAccessCookie(res, cookieConfig);
  clearRefreshCookie(res, cookieConfig);
};

/** Reads the refresh cookie once and passes it on, so every route that needs it handles the cookie the same way. */
const withRefreshCookie =
  (handle: (refreshToken: string | undefined, res: Response) => Promise<void>) => (req: Request, res: Response) =>
    handle(readRefreshCookie(req), res);

const handleRefresh = (services: AuthServices, cookieConfig: CookieConfig) =>
  withRefreshCookie(async (refreshToken, res) => {
    if (!refreshToken) {
      throw new HttpError(401, 'UNAUTHENTICATED');
    }

    const result = await services.identity.refreshSession({ refreshToken });
    if (!result.ok) {
      clearSessionCookies(res, cookieConfig);
      throw new HttpError(401, 'REFRESH_INVALID');
    }

    respondWithSession(res, cookieConfig, result.value);
  });

const handleLogout = (services: AuthServices, cookieConfig: CookieConfig) =>
  withRefreshCookie(async (refreshToken, res) => {
    if (refreshToken) {
      await services.identity.logout({ refreshToken });
    }
    clearSessionCookies(res, cookieConfig);
    res.status(204).send();
  });

const handleMe = (req: Request, res: Response) => {
  if (!req.principal) {
    throw new HttpError(401, 'UNAUTHENTICATED');
  }
  res.json({
    user: {
      id: req.principal.userId,
      role: req.principal.role,
    },
  });
};

const handleChangePassword = (services: AuthServices) => async (req: Request, res: Response) => {
  if (!req.principal) {
    throw new HttpError(401, 'UNAUTHENTICATED');
  }

  const { currentPassword, newPassword } = req.body;
  if (!(currentPassword && newPassword)) {
    throw new HttpError(400, 'INVALID_REQUEST');
  }

  const result = await services.identity.changePassword({
    userId: asUserId(req.principal.userId),
    currentPassword,
    newPassword,
  });
  if (!result.ok) {
    if (result.error === 'INVALID_CREDENTIALS') {
      throw new HttpError(401, 'INVALID_CREDENTIALS');
    }
    throw new HttpError(400, result.error);
  }

  res.status(204).send();
};

export const authRoutes = (services: AuthServices, cookieConfig: CookieConfig, _csrfConfig: CsrfConfig): Router => {
  const router = Router();

  router.post('/login', handleLogin(services, cookieConfig));
  router.post('/refresh', handleRefresh(services, cookieConfig));
  router.post('/logout', handleLogout(services, cookieConfig));
  router.get('/me', authenticate(services.identity), handleMe);
  router.post('/password', authenticate(services.identity), handleChangePassword(services));

  return router;
};
