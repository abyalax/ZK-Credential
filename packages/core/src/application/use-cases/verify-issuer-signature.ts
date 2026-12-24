import { err, ok, type Result } from '@zk-credential/shared/src/index.js';
import type { Issuer, SignedCredential } from '../../domain/index.js';
import type { CredentialSignatureVerifier, IssuerRegistry } from '../ports/index.js';

export type IssuerSignatureError = 'ISSUER_NOT_REGISTERED' | 'CREDENTIAL_SIGNATURE_INVALID';

/** Checks that the credential's issuer is registered and that its signature verifies under that issuer's key. */
export const checkIssuerSignature = async (
  deps: { readonly issuers: IssuerRegistry; readonly signatures: CredentialSignatureVerifier },
  signed: SignedCredential,
): Promise<Result<Issuer, IssuerSignatureError>> => {
  const issuer = (await deps.issuers.list()).find((candidate) => candidate.id === signed.credential.issuerId);
  if (!issuer) return err('ISSUER_NOT_REGISTERED');
  if (!(await deps.signatures.verify(signed, issuer.publicKey))) return err('CREDENTIAL_SIGNATURE_INVALID');
  return ok(issuer);
};

export type CertificateIssuerError = IssuerSignatureError | 'CERTIFICATE_ISSUER_MISMATCH';

/** Checks the issuer signature, then that the certificate names the same issuer key. Shared by the diploma use cases. */
export const checkCertificateIssuer = async (
  deps: { readonly issuers: IssuerRegistry; readonly signatures: CredentialSignatureVerifier },
  signed: SignedCredential,
  certificateIssuerKey: string | undefined,
): Promise<Result<Issuer, CertificateIssuerError>> => {
  const checked = await checkIssuerSignature(deps, signed);
  if (!checked.ok) return err(checked.error);
  if (certificateIssuerKey !== checked.value.publicKey) return err('CERTIFICATE_ISSUER_MISMATCH');
  return ok(checked.value);
};
