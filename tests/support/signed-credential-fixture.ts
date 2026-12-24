import type { ProofGenerationInput } from '@zk-credential/core/src/application/index.js';
import {
  asChallengeValue,
  asHolderPrivateKey,
  asIssuerId,
  asVerifierId,
  createCredential,
  type Issuer,
  toGpa,
} from '@zk-credential/core/src/domain/index.js';
import { createEddsaCredentialSigner } from '@zk-credential/server/src/infrastructure.js';
import { testHolderPublicKey } from './fakes.js';

/** Student fields shared by every test credential, so fixtures only differ in their identifiers. */
export const studentCredentialFields = {
  holderPublicKey: testHolderPublicKey,
  studentNumber: '2210001',
  fullName: 'Test Student',
  degree: 'S.Kom.',
  graduationDate: '2026-08-20',
  gpa: 375,
  issuedAt: 1_700_000_000_000,
};

/** Builds a credential signed by a real EdDSA key, plus the proof input and issuer for it. */
export const buildSignedFixture = async ({
  tag,
  issuerName,
  challenge,
}: {
  tag: string;
  issuerName: string;
  challenge: string;
}) => {
  const signer = await createEddsaCredentialSigner('11'.repeat(32));
  const created = createCredential({
    id: `cred-${tag}`,
    issuerId: `issuer-${tag}`,
    ...studentCredentialFields,
  });
  const threshold = toGpa(300);
  if (!(created.ok && threshold.ok)) throw new Error('invalid fixture');
  const issuer: Issuer = {
    id: asIssuerId(`issuer-${tag}`),
    name: issuerName,
    publicKey: signer.publicKey,
  };
  const input: ProofGenerationInput = {
    signedCredential: { credential: created.value, signature: await signer.sign(created.value) },
    holderPrivateKey: asHolderPrivateKey('777'),
    request: {
      verifierId: asVerifierId(`verifier-${tag}`),
      challenge: asChallengeValue(challenge),
      gpaThreshold: threshold.value,
    },
  };
  return { input, issuer };
};
