import { Router } from 'express';
import { asChallengeValue, asCredentialId, asVerifierId } from '../../../domain/index.js';
import { ok } from '../../../shared/index.js';
import { credentialView, proofView } from '../../presenters/index.js';
import { requirePermission } from '../identity/index.js';
import { parseCreateProof } from '../parsing.js';
import type { HttpServices } from '../services.js';

/** `GET /api/holder/credentials`, `POST /api/holder/proofs`. */
export const holderRoutes = (services: HttpServices): Router => {
  const router = Router();

  // GET /api/holder/credentials - holder:credential:read (holder only)
  router.get(
    '/holder/credentials',
    (req, res, next) => {
      if (services.identity) return requirePermission('holder:credential:read')(req, res, next);
      next();
    },
    async (_req, res) => {
      const [holder, stored] = await Promise.all([services.holderKeyring.current(), services.listCredentials()]);
      res.json(stored.filter(({ credential }) => credential.holderPublicKey === holder.publicKey).map(credentialView));
    },
  );

  // POST /api/holder/proofs - proof:create (holder only)
  router.post(
    '/holder/proofs',
    (req, res, next) => {
      if (services.identity) return requirePermission('proof:create')(req, res, next);
      next();
    },
    async (req, res) => {
      const input = parseCreateProof(req.body);
      const holder = await services.holderKeyring.current();

      const startedAt = services.clock.now();
      const result = await services.generateProof({
        credentialId: asCredentialId(input.credentialId),
        holderPrivateKey: holder.privateKey,
        request: {
          verifierId: asVerifierId(input.verifierId),
          challenge: asChallengeValue(input.challenge),
          gpaThreshold: input.threshold,
        },
      });
      res.json(result.ok ? ok(proofView(result.value, services.clock.now() - startedAt)) : result);
    },
  );

  return router;
};
