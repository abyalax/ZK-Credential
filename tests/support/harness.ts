import {
  type CredentialSigner,
  type CredentialUseCaseDeps,
  type DisclosureControl,
  type ProofEngine,
  wireCoreUseCases,
} from '@zk-credential/core/src/application/index.js';
import {
  asVerifierId,
  type Gpa,
  type HolderPrivateKey,
  type HolderPublicKey,
  type Issuer,
  type Proof,
  toGpa,
  type VerifierId,
} from '@zk-credential/core/src/domain/index.js';
import {
  createInMemoryChallengeStore,
  createInMemoryCredentialRepository,
  createStaticIssuerRegistry,
} from '@zk-credential/server/src/infrastructure.js';
import {
  createFakeClock,
  createFakeProofEngine,
  createFakeRandomness,
  createFakeSigner,
  testHolderPrivateKey,
  testHolderPublicKey,
  testIssuer,
} from './fakes.js';

export const gpa = (scaled: number): Gpa => {
  const result = toGpa(scaled);
  if (!result.ok) throw new Error(`invalid test GPA: ${scaled}`);
  return result.value;
};

export const verifierA: VerifierId = asVerifierId('verifier-a');
export const verifierB: VerifierId = asVerifierId('verifier-b');

export interface HarnessOptions {
  /** Defaults to the fake engine; pass a real one to run the same flows with real proofs. */
  readonly proofEngine?: ProofEngine;
  /** Defaults to the fake signer; pass a real one (with its `issuer`) for real proofs. */
  readonly signer?: CredentialSigner;
  /** Registered issuer. Defaults to `testIssuer`, which only the fake signer matches. */
  readonly issuer?: Issuer;
  /** Holder key pair. Defaults to the fake keys, which only the fake engine accepts. */
  readonly holder?: { readonly publicKey: HolderPublicKey; readonly privateKey: HolderPrivateKey };
  /** Holder-side cumulative disclosure control (P10). Omitted: every threshold is answered. */
  readonly disclosure?: DisclosureControl;
}

const withDefaultParties = (options: HarnessOptions) => ({
  issuer: options.issuer ?? testIssuer,
  holder: options.holder ?? { publicKey: testHolderPublicKey, privateKey: testHolderPrivateKey },
});

const disclosureDeps = (options: HarnessOptions) => (options.disclosure ? { disclosure: options.disclosure } : {});

/** Wires the credential use cases to the harness ports, with the disclosure control the options choose. */
const wireHarnessUseCases = (ports: Omit<CredentialUseCaseDeps, 'disclosure'>, options: HarnessOptions) =>
  wireCoreUseCases({ ...ports, ...disclosureDeps(options) });

/** Wires the use cases to in-memory adapters and fakes, as a composition root would. */
export const createHarness = (options: HarnessOptions = {}) => {
  const clock = createFakeClock();
  const randomness = createFakeRandomness();
  const credentials = createInMemoryCredentialRepository();
  const challenges = createInMemoryChallengeStore();
  const { issuer, holder } = withDefaultParties(options);
  const issuers = createStaticIssuerRegistry([issuer]);
  const { proofEngine = createFakeProofEngine(), signer = createFakeSigner() } = options;

  const { issueCredential, issueChallenge, generateProof, verifyCredential } = wireHarnessUseCases(
    { credentials, issuers, signer, challenges, proofEngine, clock, randomness },
    options,
  );

  /** Issues a credential with the given GPA and returns its id. */
  const issueTestCredential = async (gpaScaled = 375) => {
    const result = await issueCredential({
      issuerId: issuer.id,
      holderPublicKey: holder.publicKey,
      studentNumber: '2210001',
      fullName: 'Test Student',
      degree: 'S.Kom.',
      graduationDate: '2026-08-20',
      gpa: gpaScaled,
    });
    if (!result.ok) throw new Error(`issuance failed: ${result.error}`);
    return result.value.credential.id;
  };

  /** Full happy-path presentation: new challenge for `verifierId`, then a proof for it. */
  const presentProof = async (
    credentialId: Awaited<ReturnType<typeof issueTestCredential>>,
    verifierId: VerifierId = verifierA,
    threshold = gpa(300),
  ): Promise<Proof> => {
    const challenge = await issueChallenge({ verifierId });
    const proof = await generateProof({
      credentialId,
      holderPrivateKey: holder.privateKey,
      request: { verifierId, challenge: challenge.value, gpaThreshold: threshold },
    });
    if (!proof.ok) throw new Error(`proof generation failed: ${proof.error}`);
    return proof.value;
  };

  return {
    clock,
    issuers,
    challenges,
    issueCredential,
    issueChallenge,
    generateProof,
    verifyCredential,
    issueTestCredential,
    presentProof,
  };
};

/** The verifier policy most tests use: verifier A, GPA of at least 3.00. */
export const defaultPolicy = { verifierId: verifierA, requiredGpaThreshold: gpa(300) };

/** A harness with one 375-GPA credential, presented under a fresh challenge. */
export const presentFreshCredential = async () => {
  const h = createHarness();
  return { h, proof: await h.presentProof(await h.issueTestCredential(375)) };
};
