import {
  asChallengeValue,
  asVerifierId,
  type Credential,
  type Issuer,
  type SignedCredential,
} from '@zk-credential/core/src/domain/index.js';
import { type createSnarkjsProofEngine, issuerVariant } from '@zk-credential/server/src/infrastructure.js';
// jscpd:ignore-start
import { InfrastructureError } from '@zk-credential/shared/src/index.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestCredential, createTestIssuer, startEngine, zkLifecycle } from '../support/zk-fixtures.js';

// jscpd:ignore-end

const ISSUER_SECRET = '11'.repeat(32);
const OTHER_ISSUER_SECRET = '22'.repeat(32);
const holderPrivateKey = '123';

let issuer: Issuer;
let signer: Awaited<ReturnType<typeof createTestIssuer>>['signer'];
let engine: Awaited<ReturnType<typeof createSnarkjsProofEngine>>;
let credential: Credential;
const lifecycle = zkLifecycle();

beforeAll(async () => {
  ({ signer, issuer } = await createTestIssuer('issuer-p1', 'P1 test issuer', ISSUER_SECRET));
  credential = createTestCredential({
    id: 'p1-credential',
    issuerId: issuer.id,
    holderPublicKey: holderPrivateKey,
    fullName: 'P1 Test Student',
  });
  engine = await startEngine(lifecycle, issuerVariant, { list: async () => [issuer] });
});

const prove = (signedCredential: SignedCredential) =>
  engine.generate({
    signedCredential,
    holderPrivateKey: holderPrivateKey as never,
    request: {
      verifierId: asVerifierId('p1-verifier'),
      challenge: asChallengeValue('p1-challenge'),
      gpaThreshold: 300 as never,
    },
  });

describe('issuer circuit variant', () => {
  it('accepts a valid EdDSA-Poseidon signature and exposes issuer key hash plus threshold', async () => {
    const signedCredential = { credential, signature: await signer.sign(credential) };
    const proof = await prove(signedCredential);

    expect(proof.publicSignals.gpaThreshold).toBe(300);
    expect(await engine.verify(proof)).toBe(true);
  });

  it('rejects a credential whose attributes changed after signing', async () => {
    const signature = await signer.sign(credential);
    const changed = { ...credential, fullName: 'Changed Student' } as Credential;
    await expect(prove({ credential: changed, signature })).rejects.toBeInstanceOf(InfrastructureError);
  });

  it('rejects a signature made by a different issuer', async () => {
    const { signer: otherSigner } = await createTestIssuer('issuer-other', 'Other test issuer', OTHER_ISSUER_SECRET);
    const signature = await otherSigner.sign(credential);
    await expect(prove({ credential, signature })).rejects.toBeInstanceOf(InfrastructureError);
  });

  it('rejects a malformed signature before witness generation', async () => {
    await expect(prove({ credential, signature: 'not-json' as never })).rejects.toMatchObject({
      name: 'InfrastructureError',
      cause: expect.objectContaining({ message: 'Issuer signature is not valid JSON' }),
    });
  });
});
