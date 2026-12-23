import { asCredentialId, type Permission } from '@zk-credential/core/src/domain/index.js';
import { ok } from '@zk-credential/shared/src/index.js';
import { type NextFunction, type Request, type Response, Router } from 'express';
import { HttpError } from '../http-error.js';
import { requirePermission } from '../identity/index.js';
import type { HttpServices } from '../services.js';

const withPermission = (services: HttpServices, permission: Permission) => (req: Request, res: Response, next: NextFunction) => {
  if (services.identity) return requirePermission(permission)(req, res, next);
  next();
};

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
    const { fullName, studentNumber, degree, graduationDate, gpa } = signed.credential;
    res.json({ valid: true, issuer: issuer.name, fullName, studentNumber, degree, graduationDate, gpa });
  });

  return router;
};
