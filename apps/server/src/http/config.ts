import { loadIdentityConfig } from '../composition/index.js';

export interface HttpConfig {
  /** Always loopback: the server has no authentication. */
  readonly host: '127.0.0.1';
  readonly port: number;
  readonly identity?: {
    readonly jwtSecret: string;
    readonly accessTtlSeconds: number;
    readonly refreshTtlDays: number;
    readonly cookieSecure: boolean;
    readonly allowedOrigins: readonly string[];
  };
}

/** Same port as `VITE_API_PROXY` in web/.env.example. */
export const DEFAULT_HTTP_PORT = 8787;

type Env = Readonly<Record<string, string | undefined>>;

export const loadHttpConfig = (env: Env): HttpConfig => {
  const raw = env.ZK_HTTP_PORT?.trim();
  if (!raw) return { host: '127.0.0.1', port: DEFAULT_HTTP_PORT };
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new TypeError('ZK_HTTP_PORT must be a port number (0-65535)');

  // Try to load identity config; if it fails, auth is not enabled
  let identity: HttpConfig['identity'] | undefined;
  try {
    const identityConfig = loadIdentityConfig(env);
    identity = {
      jwtSecret: identityConfig.jwtSecret,
      accessTtlSeconds: identityConfig.accessTtlSeconds,
      refreshTtlDays: identityConfig.refreshTtlDays,
      cookieSecure: identityConfig.cookieSecure,
      allowedOrigins: identityConfig.allowedOrigins,
    };
  } catch {
    // Auth not enabled, ignore
  }

  return { host: '127.0.0.1', port, identity };
};
