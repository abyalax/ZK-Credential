import { asCredentialId } from '@zk-credential/core/src/domain/index.js';
import { ok } from '@zk-credential/shared/src/index.js';
import { Router } from 'express';
import { diplomaFields } from '../../presenters/index.js';
import { HttpError } from '../http-error.js';
import type { HttpServices } from '../services.js';
import { withPermission } from './with-permission.js';

/** `GET /api/issuer/credentials/:id/diploma`, `POST /api/verifier/diplomas`. PDFs travel as base64 JSON. */
export const diplomaRoutes = (services: HttpServices): Router => {
  const router = Router();

  router.get('/issuer/credentials/:id/diploma', withPermission(services, 'credential:issue'), async (req, res) => {
    const id = String(req.params.id);
    const result = await services.diplomas.publish(asCredentialId(id));
    if (!result.ok) {
      res.json(result);
      return;
    }
    res.json(ok({ fileName: `ijazah-${id}.pdf`, pdfBase64: Buffer.from(result.value.pdf).toString('base64') }));
  });

  router.post('/verifier/diplomas', withPermission(services, 'verification:run'), async (req, res) => {
    const { pdfBase64 } = (req.body ?? {}) as { pdfBase64?: unknown };
    if (typeof pdfBase64 !== 'string' || pdfBase64 === '') throw new HttpError(400, 'INVALID_REQUEST');
    const result = await services.diplomas.verify(Buffer.from(pdfBase64, 'base64'));
    if (!result.ok) {
      res.json({ valid: false, reason: result.error });
      return;
    }
    const { issuer, signed } = result.value;
    res.json({ valid: true, issuer: issuer.name, ...diplomaFields(signed) });
  });

  return router;
};
