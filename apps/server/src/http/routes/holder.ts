import {
  asChallengeValue,
  asCredentialId,
  asVerifierId,
  formatDisclosureRejection,
} from '@zk-credential/core/src/domain/index.js';
import { ok } from '@zk-credential/shared/src/index.js';
import { Router } from 'express';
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
      if (result.ok) {
        res.json(ok(proofView(result.value, services.clock.now() - startedAt)));
      } else {
        const error =
          result.error === 'THRESHOLD_NOT_ON_GRID' || result.error === 'DISCLOSURE_BUDGET_EXHAUSTED'
            ? formatDisclosureRejection(result.error)
            : result.error;
        res.json({ ok: false, error });
      }
    },
  );

  return router;
};
