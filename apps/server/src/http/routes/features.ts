import { Router } from 'express';
import { publicFeaturesView } from '../../presenters/index.js';
import type { HttpServices } from '../services.js';

/**
 * `GET /api/features`: public and mounted before any authentication, because the client needs it
 * before login. Only `name` and `enabled`; params and sources stay in the CLI (`features`).
 */
export const featuresRoutes = (services: HttpServices): Router => {
  const router = Router();

  router.get('/features', (_req, res) => {
    res.json(publicFeaturesView(services.resolveFeatures()));
  });

  return router;
};
