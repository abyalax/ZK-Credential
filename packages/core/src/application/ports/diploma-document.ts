import type { Result } from '@zk-credential/shared/src/index.js';
import type { Issuer, SignedCredential } from '../../domain/index.js';

export type DiplomaDocumentError = 'PDF_NOT_SIGNED' | 'PDF_MODIFIED' | 'PDF_SIGNATURE_INVALID' | 'CREDENTIAL_ATTACHMENT_INVALID';

export interface DiplomaContent {
  readonly signed: SignedCredential;
  /** Issuer EdDSA key declared by the certificate that verified the PDF. */
  readonly certificateIssuerKey: string | undefined;
}

/** Renders and reads diploma PDFs, bound to one university certificate. */
export interface DiplomaDocument {
  readonly certificateIssuerKey: string | undefined;
  inspect: (pdf: Uint8Array) => Promise<Result<DiplomaContent, DiplomaDocumentError>>;
}

export interface DiplomaPublisher extends DiplomaDocument {
  render: (signed: SignedCredential, issuer: Issuer) => Promise<Uint8Array>;
}

/** Checks the issuer's EdDSA-Poseidon signature over a credential, outside the circuit. */
export interface CredentialSignatureVerifier {
  verify: (signed: SignedCredential, issuerPublicKey: string) => Promise<boolean>;
}
