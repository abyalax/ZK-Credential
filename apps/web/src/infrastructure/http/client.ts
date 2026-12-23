import type { Result } from '@/shared';

/** Domain results travel as `{ ok, value | error }` with HTTP 200. Only malformed requests and infra failures use 4xx/5xx. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  return text === '' ? undefined : JSON.parse(text);
};

// P13: Single-flight refresh handling
let refreshPromise: Promise<void> | null = null;

const refreshToken = async (): Promise<void> => {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });
      if (!response.ok) {
        // Refresh failed, clear cookies by logging out
        await fetch('/api/auth/logout', { method: 'POST' });
        throw new HttpError(401, 'REFRESH_FAILED');
      }
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

export const requestJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
  });
  const body = await parseBody(response);

  // P13: Handle 401 with single-flight refresh
  if (response.status === 401 && !path.startsWith('/api/auth')) {
    try {
      await refreshToken();
      // Retry the original request after refresh
      const retryResponse = await fetch(path, {
        ...init,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init?.headers },
      });
      const retryBody = await parseBody(retryResponse);
      if (!retryResponse.ok) {
        const code = (retryBody as { error?: string } | undefined)?.error ?? `HTTP_${retryResponse.status}`;
        throw new HttpError(retryResponse.status, code);
      }
      return retryBody as T;
    } catch {
      // Refresh failed, throw original error
      const code = (body as { error?: string } | undefined)?.error ?? `HTTP_${response.status}`;
      throw new HttpError(response.status, code);
    }
  }

  if (!response.ok) {
    const code = (body as { error?: string } | undefined)?.error ?? `HTTP_${response.status}`;
    throw new HttpError(response.status, code);
  }
  return body as T;
};

export const get = <T>(path: string): Promise<T> => requestJson<T>(path);

export const post = <T>(path: string, body: unknown): Promise<T> =>
  requestJson<T>(path, { method: 'POST', body: JSON.stringify(body) });

export type Envelope<T, E> = Result<T, E>;
