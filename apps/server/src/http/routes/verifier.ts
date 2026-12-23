import type { Permission, Proof } from '@zk-credential/core/src/domain/index.js';
import {
  asChallengeValue,
  asIssuerPublicKey,
  asProofPayload,
  asVerifierId,
  challengeStatus,
} from '@zk-credential/core/src/domain/index.js';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { challengeListingView, challengeView, verificationView } from '../../presenters/index.js';
import { requirePermission } from '../identity/index.js';
import { parseIssueChallenge, parseVerify } from '../parsing.js';
import type { HttpServices } from '../services.js';

const withPermission = (services: HttpServices, permission: Permission) => (req: Request, res: Response, next: NextFunction) => {
  if (services.identity) return requirePermission(permission)(req, res, next);
  next();
};

const handleListChallenges = (services: HttpServices) => async (_req: Request, res: Response) => {
  res.json((await services.listChallenges()).map(challengeListingView));
};

const handleIssueChallenge = (services: HttpServices) => async (req: Request, res: Response) => {
  const input = parseIssueChallenge(req.body);
  const challenge = await services.issueChallenge({ verifierId: asVerifierId(input.verifierId), ttlMs: input.ttlMs });
  const status = challengeStatus({ challenge, consumedAt: undefined }, services.clock.now());
  res.json(challengeView(challenge, status));
};

const handleVerify = (services: HttpServices) => async (req: Request, res: Response) => {
  const input = parseVerify(req.body);
  const proof: Proof = {
    protocol: 'groth16',
    payload: asProofPayload(input.payload),
    publicSignals: {
      issuerPublicKey: asIssuerPublicKey(input.signals.issuerPublicKey),
      gpaThreshold: input.signals.gpaThreshold,
      challenge: asChallengeValue(input.signals.challenge),
      verifierId: asVerifierId(input.signals.verifierId),
    },
  };
  const startedAt = services.clock.now();
  const verdict = await services.verifyCredential({
    proof,
    policy: { verifierId: asVerifierId(input.verifierId), requiredGpaThreshold: input.requiredThreshold },
  });
  const durationMs = services.clock.now() - startedAt;
  res.json(verificationView(verdict, durationMs));
};

/** `GET|POST /api/verifier/challenges`, `POST /api/verifier/verifications`. */
export const verifierRoutes = (services: HttpServices): Router => {
  const router = Router();

  router.get('/verifier/challenges', withPermission(services, 'challenge:list'), handleListChallenges(services));
  router.post('/verifier/challenges', withPermission(services, 'challenge:issue'), handleIssueChallenge(services));
  router.post('/verifier/verifications', withPermission(services, 'verification:run'), handleVerify(services));

  return router;
};
