import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import type { CredentialId, SignedCredential } from '../../domain/index.js';
import type { CredentialRepository, CredentialSignatureVerifier, DiplomaPublisher, IssuerRegistry } from '../ports/index.js';
import { checkCertificateIssuer } from './verify-issuer-signature.js';

export interface IssueDiplomaDeps {
  readonly credentials: CredentialRepository;
  readonly issuers: IssuerRegistry;
  readonly signatures: CredentialSignatureVerifier;
  readonly documents: DiplomaPublisher;
}

export type IssueDiplomaError =
  | 'CREDENTIAL_NOT_FOUND'
  | 'ISSUER_NOT_REGISTERED'
  | 'CERTIFICATE_ISSUER_MISMATCH'
  | 'CREDENTIAL_SIGNATURE_INVALID';

export const makeIssueDiploma =
  (deps: IssueDiplomaDeps) =>
  async (id: CredentialId): Promise<Result<{ signed: SignedCredential; pdf: Uint8Array }, IssueDiplomaError>> => {
    const signed = await deps.credentials.findById(id);
    if (!signed) return err('CREDENTIAL_NOT_FOUND');
    const checked = await checkCertificateIssuer(deps, signed, deps.documents.certificateIssuerKey);
    if (!checked.ok) return err(checked.error);
    const issuer = checked.value;
    return ok({ signed, pdf: await deps.documents.render(signed, issuer) });
  };
