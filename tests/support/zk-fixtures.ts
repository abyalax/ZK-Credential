import { type Credential, createCredential, type Issuer, type Proof } from '@zk-credential/core/src/domain/index.js';
import { createEddsaCredentialSigner, createSnarkjsProofEngine } from '@zk-credential/server/src/infrastructure.js';
import { afterAll, expect } from 'vitest';
import { type createHarness, gpa, verifierA } from './harness.js';
import { TestLifecycle } from './lifecycle.js';

// -----------------------------------------------------------------------------
// Lifecycle and engine
// -----------------------------------------------------------------------------

type ProofEngineOptions = Parameters<typeof createSnarkjsProofEngine>[0];

/** Creates a lifecycle and closes all tracked resources after the suite. */
export const zkLifecycle = (): TestLifecycle => {
  const lifecycle = new TestLifecycle();
  afterAll(async () => lifecycle.close());
  return lifecycle;
};

/** Creates a real proof engine and tracks it for cleanup. */
export const createTrackedZkEngine = async (lifecycle: TestLifecycle, options: ProofEngineOptions) =>
  lifecycle.track(await createSnarkjsProofEngine(options));

/** Starts a Groth16 proof engine for a specific circuit variant. */
export const startEngine = (
  lifecycle: TestLifecycle,
  variant: ProofEngineOptions['variant'],
  issuers: ProofEngineOptions['issuers'],
) => createTrackedZkEngine(lifecycle, { variant, issuers });

// -----------------------------------------------------------------------------
// Deterministic fixtures
// -----------------------------------------------------------------------------

/** Deterministic randomness for reproducible keys and proofs. */
export const deterministic = (byte: number) => (size: number) => new Uint8Array(size).fill(byte);

/** Creates an issuer with a deterministic EdDSA signing key. */
export const createTestIssuer = async (id: string, name: string, secret: string) => {
  const signer = await createEddsaCredentialSigner(secret);
  const issuer: Issuer = {
    id: id as Issuer['id'],
    name,
    publicKey: signer.publicKey,
  };

  return { signer, issuer };
};

type CredentialInput = Parameters<typeof createCredential>[0];

type CredentialFields = Pick<CredentialInput, 'id' | 'issuerId' | 'holderPublicKey' | 'fullName'> & {
  gpa?: CredentialInput['gpa'];
};

/** Builds a valid diploma credential, defaulting to a 3.75 GPA. */
export const createTestCredential = (fields: CredentialFields): Credential => {
  const { gpa: score = 375, ...identity } = fields;

  const created = createCredential({
    ...identity,
    studentNumber: '2210001',
    degree: 'S.Kom.',
    graduationDate: '2026-08-20',
    gpa: score,
    issuedAt: 1_700_000_000_000,
  });

  if (!created.ok) {
    throw new Error(`invalid test credential: ${fields.id}`);
  }

  return created.value;
};

// -----------------------------------------------------------------------------
// Proof configuration and payload
// -----------------------------------------------------------------------------

/** Default verifier policy: verifier A with a GPA threshold of 3.00. */
export const zkPolicy = {
  verifierId: verifierA,
  requiredGpaThreshold: gpa(300),
};

/** The JSON payload serialized by the proof engine. */
export interface ZkPayload {
  proof: {
    pi_a: string[];
    pi_b: string[][];
    pi_c: string[];
    protocol: string;
    curve: string;
  };
  publicSignals: string[];
}

/** Returns a copy of the proof with its serialized payload modified. */
export const withZkPayload = (proof: Proof, change: (payload: ZkPayload) => void): Proof => {
  const payload = JSON.parse(proof.payload) as ZkPayload;
  change(payload);

  return {
    ...proof,
    payload: JSON.stringify(payload) as Proof['payload'],
  };
};

/** Returns a copy of the proof with selected public claims replaced. */
export const relabelClaims = (proof: Proof, claims: Partial<Proof['publicSignals']>): Proof => ({
  ...proof,
  publicSignals: { ...proof.publicSignals, ...claims },
});

// -----------------------------------------------------------------------------
// Assertions
// -----------------------------------------------------------------------------

/** Expected domain result when a circuit rejects a presentation proof. */
export const PROOF_INVALID_RESULT = {
  ok: false,
  error: 'PROOF_INVALID',
} as const;

type Verifier = Pick<ReturnType<typeof createHarness>, 'verifyCredential'>;

/** Asserts that the verifier rejects a proof under the default ZK policy. */
export const expectProofInvalid = async (verifier: Verifier, proof: Proof): Promise<void> => {
  expect(await verifier.verifyCredential({ proof, policy: zkPolicy })).toEqual(PROOF_INVALID_RESULT);
};
