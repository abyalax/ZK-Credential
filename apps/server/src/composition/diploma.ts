import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  type CredentialRepository,
  type IssuerRegistry,
  makeIssueDiploma,
  makeVerifyDiploma,
} from '@zk-credential/core/src/application/index.js';
import type { CredentialId, Issuer } from '@zk-credential/core/src/domain/index.js';
import { err } from '@zk-credential/shared/src/index.js';
import {
  createDiplomaPublisher,
  createDiplomaReader,
  createEddsaCredentialVerifier,
  createUniversityCertificate,
} from '../infrastructure.js';

export const certificatePaths = (stateDir: string) => ({
  p12: join(stateDir, 'university.p12'),
  certificate: join(stateDir, 'university-cert.pem'),
});

const readOptional = (path: string): Promise<Buffer | undefined> =>
  readFile(path).catch((error: NodeJS.ErrnoException): undefined => {
    if (error.code === 'ENOENT') return;
    throw error;
  });

/** Creates the university certificate unless one exists; replacing it would invalidate published diplomas. */
export const ensureCertificate = async (stateDir: string, issuer: Issuer): Promise<boolean> => {
  const paths = certificatePaths(stateDir);
  if (await readOptional(paths.p12)) return false;
  const { p12, certificatePem } = createUniversityCertificate(issuer.name, issuer.publicKey);
  await mkdir(stateDir, { recursive: true });
  await writeFile(paths.p12, p12, { mode: 0o600, flag: 'wx' });
  await writeFile(paths.certificate, certificatePem);
  return true;
};

export interface DiplomaServiceDeps {
  readonly stateDir: string;
  readonly issuer: Issuer;
  readonly issuers: IssuerRegistry;
  readonly credentials: CredentialRepository;
}

export const createDiplomaServices = ({ stateDir, issuer, issuers, credentials }: DiplomaServiceDeps) => {
  const paths = certificatePaths(stateDir);
  // Shared so concurrent first downloads create a single certificate.
  let ready: Promise<boolean> | undefined;
  return {
    async publish(id: CredentialId) {
      ready ??= ensureCertificate(stateDir, issuer);
      await ready;
      const documents = createDiplomaPublisher(await readFile(paths.p12), await readFile(paths.certificate, 'utf8'));
      return makeIssueDiploma({ credentials, issuers, signatures: await createEddsaCredentialVerifier(), documents })(id);
    },
    async verify(pdf: Uint8Array) {
      const pem = await readOptional(paths.certificate);
      if (!pem) return err('CERTIFICATE_NOT_FOUND' as const);
      const documents = createDiplomaReader(pem.toString('utf8'));
      return makeVerifyDiploma({ issuers, signatures: await createEddsaCredentialVerifier(), documents })(pdf);
    },
  };
};

export type DiplomaServices = ReturnType<typeof createDiplomaServices>;
