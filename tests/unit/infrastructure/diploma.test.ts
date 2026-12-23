import { makeIssueCredential, makeIssueDiploma, makeVerifyDiploma } from '@zk-credential/core/src/application/index.js';
import { asIssuerId, type Issuer } from '@zk-credential/core/src/domain/index.js';
import {
  createDiplomaPublisher,
  createEddsaCredentialSigner,
  createEddsaCredentialVerifier,
  createInMemoryCredentialRepository,
  createStaticIssuerRegistry,
  createUniversityCertificate,
  generateIssuerPrivateKey,
} from '@zk-credential/server/src/infrastructure.js';
import { describe, expect, it } from 'vitest';
import { createFakeClock, createFakeRandomness } from '../../support/fakes.js';

const setup = async () => {
  const signer = await createEddsaCredentialSigner(generateIssuerPrivateKey());
  const issuer: Issuer = { id: asIssuerId('univ'), name: 'Universitas Contoh', publicKey: signer.publicKey };
  const issuers = createStaticIssuerRegistry([issuer]);
  const credentials = createInMemoryCredentialRepository();
  const signatures = await createEddsaCredentialVerifier();
  const certificate = createUniversityCertificate(issuer.name, issuer.publicKey);
  const documents = createDiplomaPublisher(certificate.p12, certificate.certificatePem);
  const issued = await makeIssueCredential({
    credentials,
    issuers,
    signer,
    clock: createFakeClock(),
    randomness: createFakeRandomness(),
  })({
    issuerId: issuer.id,
    holderPublicKey: '12345',
    studentNumber: '2210001',
    fullName: 'Test Student',
    degree: 'Sarjana Komputer (S.Kom.)',
    graduationDate: '2026-08-20',
    gpa: 375,
  });
  if (!issued.ok) throw new Error(issued.error);
  const diploma = await makeIssueDiploma({ credentials, issuers, signatures, documents })(issued.value.credential.id);
  if (!diploma.ok) throw new Error(diploma.error);
  const verify = makeVerifyDiploma({ issuers, signatures, documents });
  return { issuer, signatures, documents, signed: issued.value, pdf: Buffer.from(diploma.value.pdf), verify };
};

describe('PDF diploma', () => {
  it('accepts a genuine diploma and rejects every alteration', async () => {
    const { issuer, signatures, documents, signed, pdf, verify } = await setup();
    expect(await verify(pdf)).toMatchObject({ ok: true, value: { signed: { credential: { gpa: 375 } } } });

    const edited = Buffer.from(pdf);
    edited[20] = (edited[20] ?? 0) ^ 1;
    expect(await verify(edited)).toEqual({ ok: false, error: 'PDF_SIGNATURE_INVALID' });
    expect(await verify(Buffer.concat([pdf, Buffer.from('\n%x')]))).toEqual({ ok: false, error: 'PDF_MODIFIED' });
    expect(await verify(Buffer.from('%PDF-1.7'))).toEqual({ ok: false, error: 'PDF_NOT_SIGNED' });

    // A forger with their own certificate that claims the same issuer key.
    const fake = createUniversityCertificate(issuer.name, issuer.publicKey);
    const forger = createDiplomaPublisher(fake.p12, fake.certificatePem);
    expect(await verify(await forger.render(signed, issuer))).toEqual({ ok: false, error: 'PDF_SIGNATURE_INVALID' });

    // Even a university-signed PDF is rejected when the credential does not match the EdDSA signature.
    const altered = { ...signed, credential: { ...signed.credential, fullName: 'Someone Else' } };
    expect(await verify(await documents.render(altered, issuer))).toEqual({ ok: false, error: 'CREDENTIAL_SIGNATURE_INVALID' });

    const untrusted = makeVerifyDiploma({ issuers: createStaticIssuerRegistry([]), signatures, documents });
    expect(await untrusted(pdf)).toEqual({ ok: false, error: 'ISSUER_NOT_REGISTERED' });
  }, 30_000);
});
