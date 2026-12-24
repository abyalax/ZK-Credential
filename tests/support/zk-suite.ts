import { type Credential, createCredential, type Issuer } from '@zk-credential/core/src/domain/index.js';
import { createEddsaCredentialSigner, createSnarkjsProofEngine } from '@zk-credential/server/src/infrastructure.js';
import { afterAll } from 'vitest';
import { TestLifecycle } from './lifecycle.js';

/**
 * Shared setup for the real-proof suites in tests/zk. Each file gets its own lifecycle, which closes
 * every engine created on it once that file's tests have finished.
 */
export const useZkLifecycle = (): TestLifecycle => {
  const lifecycle = new TestLifecycle();
  afterAll(() => lifecycle.close());
  return lifecycle;
};

type ProofEngineOptions = Parameters<typeof createSnarkjsProofEngine>[0];

/** Creates a real proof engine for one circuit variant and tracks it on the lifecycle. */
export const createTrackedZkEngine = async (lifecycle: TestLifecycle, options: ProofEngineOptions) =>
  lifecycle.track(await createSnarkjsProofEngine(options));

/** Creates an issuer with a deterministic EdDSA signing key. */
export const createTestIssuer = async (id: string, name: string, secret: string) => {
  const signer = await createEddsaCredentialSigner(secret);
  const issuer: Issuer = { id: id as Issuer['id'], name, publicKey: signer.publicKey };
  return { signer, issuer };
};

type CredentialFields = Parameters<typeof createCredential>[0];

/** Builds a valid credential. The fields a test varies are passed in; the rest are fixed diploma values. */
export const createTestCredential = (
  fields: Pick<CredentialFields, 'id' | 'issuerId' | 'holderPublicKey' | 'fullName' | 'gpa'>,
): Credential => {
  const created = createCredential({
    studentNumber: '2210001',
    degree: 'S.Kom.',
    graduationDate: '2026-08-20',
    issuedAt: 1_700_000_000_000,
    ...fields,
  });
  if (!created.ok) throw new Error(`invalid test credential: ${fields.id}`);
  return created.value;
};
