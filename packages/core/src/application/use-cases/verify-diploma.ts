import type { Result } from '@zk-credential/shared/src/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';
import type { Issuer, SignedCredential } from '../../domain/index.js';
import type { CredentialSignatureVerifier, DiplomaDocument, DiplomaDocumentError, IssuerRegistry } from '../ports/index.js';

export interface VerifyDiplomaDeps {
  readonly issuers: IssuerRegistry;
  readonly signatures: CredentialSignatureVerifier;
  readonly documents: DiplomaDocument;
}

export type VerifyDiplomaError =
  | DiplomaDocumentError
  | 'ISSUER_NOT_REGISTERED'
  | 'CERTIFICATE_ISSUER_MISMATCH'
  | 'CREDENTIAL_SIGNATURE_INVALID';

export const makeVerifyDiploma =
  (deps: VerifyDiplomaDeps) =>
  async (pdf: Uint8Array): Promise<Result<{ issuer: Issuer; signed: SignedCredential }, VerifyDiplomaError>> => {
    const inspected = await deps.documents.inspect(pdf);
    if (!inspected.ok) return inspected;
    const { signed, certificateIssuerKey } = inspected.value;
    const issuer = (await deps.issuers.list()).find((candidate) => candidate.id === signed.credential.issuerId);
    if (!issuer) return err('ISSUER_NOT_REGISTERED');
    if (certificateIssuerKey !== issuer.publicKey) return err('CERTIFICATE_ISSUER_MISMATCH');
    if (!(await deps.signatures.verify(signed, issuer.publicKey))) return err('CREDENTIAL_SIGNATURE_INVALID');
    return ok({ issuer, signed });
  };
