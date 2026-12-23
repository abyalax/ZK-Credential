import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import type { CredentialId, SignedCredential } from '../../domain/index.js';
import type { CredentialRepository, CredentialSignatureVerifier, DiplomaPublisher, IssuerRegistry } from '../ports/index.js';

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
    const issuer = (await deps.issuers.list()).find((candidate) => candidate.id === signed.credential.issuerId);
    if (!issuer) return err('ISSUER_NOT_REGISTERED');
    if (deps.documents.certificateIssuerKey !== issuer.publicKey) return err('CERTIFICATE_ISSUER_MISMATCH');
    if (!(await deps.signatures.verify(signed, issuer.publicKey))) return err('CREDENTIAL_SIGNATURE_INVALID');
    return ok({ signed, pdf: await deps.documents.render(signed, issuer) });
  };
