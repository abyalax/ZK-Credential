import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { makeIssueDiploma, makeVerifyDiploma } from '../../../application/index.js';
import { asCredentialId } from '../../../domain/index.js';
import {
  createDiplomaPublisher,
  createDiplomaReader,
  createEddsaCredentialVerifier,
  createFileCredentialRepository,
  createUniversityCertificate,
} from '../../../infrastructure/index.js';
import { CliError, requireFlag } from '../args.js';
import { type CliContext, printJson, statePath, withContainer } from '../context.js';
import type { Command } from './types.js';

const P12_FILE = 'university.p12';
const CERTIFICATE_FILE = 'university-cert.pem';

const readRequired = async (path: string, hint: string): Promise<Buffer> => {
  try {
    return await readFile(path);
  } catch {
    throw new CliError(`Cannot read ${path}. ${hint}`);
  }
};

const readCertificate = async (context: CliContext, path?: string): Promise<string> =>
  (await readRequired(path ?? statePath(context, CERTIFICATE_FILE), 'Run `pnpm cli diploma-cert` first.')).toString('utf8');

export const diplomaCert: Command = {
  name: 'diploma-cert',
  description: 'Issuer: create the university signing certificate (once)',
  run: (_args, context, io) =>
    withContainer(context, async ({ issuer }) => {
      const p12Path = statePath(context, P12_FILE);
      const exists = await access(p12Path).then(
        () => true,
        () => false,
      );
      // Replacing the certificate would invalidate every diploma already published.
      if (exists) throw new CliError(`Certificate already exists: ${p12Path}`);
      const { p12, certificatePem } = createUniversityCertificate(issuer.name, issuer.publicKey);
      const certificatePath = statePath(context, CERTIFICATE_FILE);
      await mkdir(context.stateDir, { recursive: true });
      await writeFile(p12Path, p12, { mode: 0o600 });
      await writeFile(certificatePath, certificatePem);
      printJson(io, { certificate: certificatePath, privateBundle: p12Path });
      return 0;
    }),
};

export const diplomaIssue: Command = {
  name: 'diploma-issue',
  description: 'Issuer: publish a signed PDF diploma: --credential-id [--out]',
  run: (args, context, io) =>
    withContainer(context, async ({ issuers }) => {
      const id = asCredentialId(requireFlag(args, 'credential-id'));
      const p12 = await readRequired(statePath(context, P12_FILE), 'Run `pnpm cli diploma-cert` first.');
      const issueDiploma = makeIssueDiploma({
        issuers,
        credentials: createFileCredentialRepository(statePath(context, 'credentials.json')),
        signatures: await createEddsaCredentialVerifier(),
        documents: createDiplomaPublisher(p12, await readCertificate(context)),
      });
      const result = await issueDiploma(id);
      if (!result.ok) throw new CliError(`Publishing failed: ${result.error}`);
      const out = args.flags.get('out') ?? statePath(context, join('diplomas', `${id}.pdf`));
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, result.value.pdf);
      printJson(io, { diplomaFile: out, credentialId: id });
      return 0;
    }),
};

export const diplomaVerify: Command = {
  name: 'diploma-verify',
  description: 'Verifier: check a PDF diploma: --file [--cert]',
  run: (args, context, io) =>
    withContainer(context, async ({ issuers }) => {
      const pdf = await readRequired(requireFlag(args, 'file'), 'Check the --file path.');
      const verifyDiploma = makeVerifyDiploma({
        issuers,
        signatures: await createEddsaCredentialVerifier(),
        documents: createDiplomaReader(await readCertificate(context, args.flags.get('cert'))),
      });
      const result = await verifyDiploma(pdf);
      if (!result.ok) {
        printJson(io, { valid: false, reason: result.error });
        return 2;
      }
      const { issuer, signed } = result.value;
      const { fullName, studentNumber, degree, graduationDate, gpa } = signed.credential;
      printJson(io, { valid: true, issuer: issuer.name, fullName, studentNumber, degree, graduationDate, gpa: gpa / 100 });
      return 0;
    }),
};
