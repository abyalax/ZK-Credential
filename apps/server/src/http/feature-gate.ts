import type { FeatureName, FeatureSet } from '@zk-credential/core/src/domain/index.js';
import { isEnabled } from '@zk-credential/core/src/domain/index.js';
import { type RequestHandler, Router } from 'express';

/**
 * Prefixes under `/api` that each feature owns (docs/architecture/feature-flag.md, section 6). Single
 * table: when a feature is off, `gate` answers these prefixes with 404 `FEATURE_DISABLED`. Features
 * without an HTTP surface (`disclosure-control`) have no entry; `auth` gets `/auth` with P13.
 */
export const FEATURE_ROUTES: Readonly<Partial<Record<FeatureName, readonly string[]>>> = {
  auth: ['/auth'],
  'manual-flow': ['/issuer', '/holder', '/verifier'],
  simulation: ['/scenarios', '/runs'],
  'api-docs': ['/docs', '/openapi.json'],
};

/** HTTP-layer error like 401/403/429: the route exists, but its feature is switched off in this process. */
export const featureDisabled =
  (feature: FeatureName): RequestHandler =>
  (_req, res) => {
    res.status(404).json({ error: 'FEATURE_DISABLED', feature });
  };

type Mount = Router | readonly Router[];

/**
 * Mounts the routers of `name` when the flag is on. When it is off, `load` is never called (nothing
 * is created, and a lazily imported module is never loaded) and a stub answers the feature's prefixes.
 * Core routes never pass through a gate.
 */
export const gate = async (features: FeatureSet, name: FeatureName, load: () => Mount | Promise<Mount>): Promise<Router> => {
  const router = Router();
  if (isEnabled(features, name)) {
    const mounted = await load();
    router.use(...(Array.isArray(mounted) ? mounted : [mounted]));
    return router;
  }
  const prefixes = FEATURE_ROUTES[name];
  if (!prefixes) throw new TypeError(`Feature ${name} has no HTTP routes to gate`);
  router.use([...prefixes], featureDisabled(name));
  return router;
};
