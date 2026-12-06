import type { Request, Response } from 'express';

export interface CookieConfig {
  readonly secure: boolean;
  readonly accessTtlSeconds: number;
  readonly refreshTtlDays: number;
}

const ACCESS_COOKIE = 'zk_at';
const REFRESH_COOKIE = 'zk_rt';

const base = (cfg: CookieConfig) => ({ httpOnly: true, sameSite: 'strict' as const, secure: cfg.secure }) as const;

export const setAccessCookie = (res: Response, token: string, cfg: CookieConfig): void => {
  res.cookie(ACCESS_COOKIE, token, {
    ...base(cfg),
    path: '/api',
    maxAge: cfg.accessTtlSeconds * 1000,
  });
};

export const setRefreshCookie = (res: Response, token: string, cfg: CookieConfig): void => {
  res.cookie(REFRESH_COOKIE, token, {
    ...base(cfg),
    path: '/api/auth',
    maxAge: cfg.refreshTtlDays * 86_400_000,
  });
};

export const clearAccessCookie = (res: Response, cfg: CookieConfig): void => {
  res.clearCookie(ACCESS_COOKIE, { ...base(cfg), path: '/api' });
};

export const clearRefreshCookie = (res: Response, cfg: CookieConfig): void => {
  res.clearCookie(REFRESH_COOKIE, { ...base(cfg), path: '/api/auth' });
};

export const readCookie = (header: string | undefined, name: string): string | undefined => {
  if (!header) return;
  const cookies = header.split(';').map((c) => c.trim());
  for (const cookie of cookies) {
    const [key, value] = cookie.split('=');
    if (key === name) return value;
  }
  return;
};

export const readAccessCookie = (req: Request): string | undefined => readCookie(req.headers.cookie, ACCESS_COOKIE);

export const readRefreshCookie = (req: Request): string | undefined => readCookie(req.headers.cookie, REFRESH_COOKIE);
