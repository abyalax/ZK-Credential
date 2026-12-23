import { ok } from '@zk-credential/shared/src/index.js';
import { Router } from 'express';
import { credentialView, issuerView } from '../../presenters/index.js';
import { requirePermission } from '../identity/index.js';
import { parseIssueCredential } from '../parsing.js';
import type { HttpServices } from '../services.js';

/** `GET /api/issuer`, `GET|POST /api/issuer/credentials`. */
export const issuerRoutes = (services: HttpServices): Router => {
  const router = Router();

  // GET /api/issuer - issuer:read (all roles)
  router.get('/issuer', async (_req, res) => {
    res.json(issuerView(await services.getIssuerProfile()));
  });

  // GET /api/issuer/credentials - credential:list-issued (issuer only)
  router.get(
    '/issuer/credentials',
    (req, res, next) => {
      if (services.identity) return requirePermission('credential:list-issued')(req, res, next);
      next();
    },
    async (_req, res) => {
      res.json((await services.listCredentials()).map(credentialView));
    },
  );

  // POST /api/issuer/credentials - credential:issue (issuer only)
  router.post(
    '/issuer/credentials',
    (req, res, next) => {
      if (services.identity) return requirePermission('credential:issue')(req, res, next);
      next();
    },
    async (req, res) => {
      const input = parseIssueCredential(req.body);
      // The holder lives in the server, so the credential is bound to its key.
      const holder = await services.holderKeyring.current();
      const result = await services.issueCredential({
        ...input,
        issuerId: services.issuer.id,
        holderPublicKey: holder.publicKey,
      });
      res.json(result.ok ? ok(credentialView(result.value)) : result);
    },
  );

  return router;
};
