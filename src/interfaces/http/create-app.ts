import express, { type Express, Router } from 'express';
import type { FeatureSet } from '../../domain/index.js';
import { i18nMiddleware, setupI18n } from '../../i18n/index.js';
import { gate } from './feature-gate.js';
import { type ErrorLogger, errorHandler, notFound } from './http-error.js';
import { authRoutes } from './identity/auth-routes.js';
import { authenticate, csrfGuard } from './identity/index.js';
import { localhostOnly } from './local-only.js';
import { featuresRoutes } from './routes/features.js';
import { holderRoutes } from './routes/holder.js';
import { issuerRoutes } from './routes/issuer.js';
import { runRoutes } from './routes/runs.js';
import { verifierRoutes } from './routes/verifier.js';
import { createRunRegistry, type RunRegistry } from './runs/run-registry.js';
import type { HttpServices } from './services.js';

export interface AppOptions {
  readonly services: HttpServices;
  /** Feature set resolved at startup; decides which routers are mounted (docs/architecture/feature-flag.md, section 6). */
  readonly features: FeatureSet;
  readonly logger?: ErrorLogger;
  readonly identityConfig?: {
    readonly accessTtlSeconds: number;
    readonly refreshTtlDays: number;
    readonly cookieSecure: boolean;
    readonly allowedOrigins: readonly string[];
  };
}

export interface App {
  readonly app: Express;
  readonly runs: RunRegistry;
}

const consoleLogger: ErrorLogger = {
  error: (message, cause) => console.error(message, cause),
};

/**
 * Builds the Express app. It only maps requests to use cases and `Result` to responses (docs/ui/contract.md).
 * Flags are read here and nowhere below: a disabled feature is absent, and its prefixes answer 404 `FEATURE_DISABLED`.
 */
export const createApp = async ({ services, features, logger = consoleLogger, identityConfig }: AppOptions): Promise<App> => {
  await setupI18n();
  // Inert until `runs.start` is called, so it stays even when `simulation` is off and `App.runs` keeps its type.
  const runs = createRunRegistry(logger);
  const api = Router();
  api.use(featuresRoutes(services)); // public: before any authentication
  // The Scalar bundle is only imported when `api-docs` is on.
  api.use(await gate(features, 'api-docs', async () => (await import('./routes/docs.js')).docsRoutes()));

  // P13: Auth routes and middleware (only when `auth` is on and identity is configured)
  if (identityConfig && services.identity) {
    const cookieConfig = {
      secure: identityConfig.cookieSecure,
      accessTtlSeconds: identityConfig.accessTtlSeconds,
      refreshTtlDays: identityConfig.refreshTtlDays,
    };
    const csrfConfig = { allowedOrigins: identityConfig.allowedOrigins };

    // Auth public routes (login, refresh, logout) - no authentication required
    api.use(
      await gate(features, 'auth', () => authRoutes({ ...services, identity: services.identity }, cookieConfig, csrfConfig)),
    );

    // CSRF guard for unsafe methods
    api.use(csrfGuard(csrfConfig));

    // Authentication middleware for protected routes
    api.use(authenticate(services.identity));
  }
  // When identity is not configured, auth routes are not mounted at all (not gated)

  // P13: Protected routes (only when `auth` is on)
  if (identityConfig && services.identity) {
    api.use(
      await gate(features, 'manual-flow', () => [issuerRoutes(services), holderRoutes(services), verifierRoutes(services)]),
    );
    api.use(await gate(features, 'simulation', () => runRoutes(services, runs)));
  } else {
    // When auth is off, routes are mounted without authentication
    api.use(
      await gate(features, 'manual-flow', () => [issuerRoutes(services), holderRoutes(services), verifierRoutes(services)]),
    );
    api.use(await gate(features, 'simulation', () => runRoutes(services, runs)));
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(localhostOnly);
  app.use(i18nMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', api);
  app.use(notFound);
  app.use(errorHandler(logger));
  return { app, runs };
};
