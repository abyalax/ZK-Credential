import { makeIssueCredential } from '@zk-credential/core/src/application/index.js';
import { asIssuerId } from '@zk-credential/core/src/domain/index.js';
import {
  createEddsaCredentialSigner,
  createInMemoryCredentialRepository,
  createStaticIssuerRegistry,
} from '@zk-credential/server/src/infrastructure.js';
import { createFakeClock, createFakeRandomness } from './fakes.js';

export const issueDiplomaFixture = async (degree: string) => {
  const signer = await createEddsaCredentialSigner('11'.repeat(32));
  const issuer = { id: asIssuerId('issuer-diploma-test'), name: 'Test University', publicKey: signer.publicKey };
  const issuers = createStaticIssuerRegistry([issuer]);
  const credentials = createInMemoryCredentialRepository();
  const issueCredential = makeIssueCredential({
    credentials,
    issuers,
    signer,
    clock: createFakeClock(),
    randomness: createFakeRandomness(),
  });
  const result = await issueCredential({
    issuerId: issuer.id,
    holderPublicKey: '12345',
    studentNumber: '2210001',
    fullName: 'Test Student',
    degree,
    graduationDate: '2026-08-20',
    gpa: 375,
  });
  if (!result.ok) throw new Error(`fixture issuance failed: ${result.error}`);
  return { signer, issuer, issuers, credentials, issued: result.value };
};
