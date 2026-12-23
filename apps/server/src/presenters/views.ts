import type { ChallengeListing, FeatureSetView, IssuerProfile } from '@zk-credential/core/src/application/index.js';
import type { Challenge, ChallengeStatus, Proof, SignedCredential } from '@zk-credential/core/src/domain/index.js';
import type { Result } from '@zk-credential/shared/src/index.js';

/** Wire shapes of docs/ui/contract.md. Mapping is explicit field by field, so a new domain field never leaks by accident. */
export interface CredentialView {
  readonly id: string;
  readonly issuerId: string;
  readonly holderPublicKey: string;
  readonly studentNumber: string;
  readonly fullName: string;
  readonly degree: string;
  readonly graduationDate: string;
  readonly gpa: number;
  readonly issuedAt: number;
}

/** The issuer signature is deliberately left out. */
export const credentialView = ({ credential }: SignedCredential): CredentialView => ({
  id: credential.id,
  issuerId: credential.issuerId,
  holderPublicKey: credential.holderPublicKey,
  studentNumber: credential.studentNumber,
  fullName: credential.fullName,
  degree: credential.degree,
  graduationDate: credential.graduationDate,
  gpa: credential.gpa,
  issuedAt: credential.issuedAt,
});

export const issuerView = ({ issuer, registered }: IssuerProfile) => ({
  id: issuer.id,
  name: issuer.name,
  publicKey: issuer.publicKey,
  registered,
});

export const challengeView = (challenge: Challenge, status: ChallengeStatus) => ({
  value: challenge.value,
  verifierId: challenge.verifierId,
  issuedAt: challenge.issuedAt,
  expiresAt: challenge.expiresAt,
  status,
});

/** `pnpm cli features`: where each value came from, so an operator can explain the effective configuration. */
export const featureSetView = ({ profile, features }: FeatureSetView) => ({
  profile,
  features: features.map(({ name, enabled, source, scope }) => ({ name, enabled, source, scope })),
});

/** `GET /api/features` is public: only `name` and `enabled`, never params, source or scope. */
export const publicFeaturesView = ({ features }: FeatureSetView) => ({
  features: features.map(({ name, enabled }) => ({ name, enabled })),
});

export const challengeListingView = ({ challenge, status }: ChallengeListing) => challengeView(challenge, status);

export const proofView = (proof: Proof, durationMs: number) => ({
  payload: proof.payload,
  publicSignals: {
    issuerPublicKey: proof.publicSignals.issuerPublicKey,
    gpaThreshold: proof.publicSignals.gpaThreshold,
    challenge: proof.publicSignals.challenge,
    verifierId: proof.publicSignals.verifierId,
  },
  sizeBytes: Buffer.byteLength(proof.payload, 'utf8'),
  durationMs,
});

/** Outcome of `verify`: a protocol rejection is a normal result, not an error, in both adapters. */
export interface VerificationView {
  readonly accepted: boolean;
  readonly stage: 'verify';
  /** `ACCEPTED` or a domain `RejectionReason`. */
  readonly reason: string;
  readonly durationMs: number;
}

export const verificationView = (verdict: Result<unknown, string>, durationMs: number): VerificationView =>
  verdict.ok
    ? { accepted: true, stage: 'verify', reason: 'ACCEPTED', durationMs }
    : { accepted: false, stage: 'verify', reason: verdict.error, durationMs };

/** Diploma fields shared by the verifier API and the CLI `verify-diploma` command. */
export const diplomaFields = ({ credential }: SignedCredential) => {
  const { fullName, studentNumber, degree, graduationDate, gpa } = credential;
  return { fullName, studentNumber, degree, graduationDate, gpa };
};
