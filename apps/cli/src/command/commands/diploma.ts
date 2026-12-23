import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { makeIssueDiploma, makeVerifyDiploma } from '@zk-credential/core/src/application/index.js';
import { asCredentialId } from '@zk-credential/core/src/domain/index.js';
import { certificatePaths, ensureCertificate } from '@zk-credential/server/src/composition/diploma.js';
import {
  createDiplomaPublisher,
  createDiplomaReader,
  createEddsaCredentialVerifier,
  createFileCredentialRepository,
} from '@zk-credential/server/src/infrastructure.js';
import { diplomaFields } from '@zk-credential/server/src/presenters/index.js';
import { CliError, requireFlag } from '../../args.js';
import { type CliContext, printJson, statePath, withContainer } from '../../context.js';
import type { Command } from './types.js';

const readRequired = async (path: string, hint: string): Promise<Buffer> => {
  try {
    return await readFile(path);
  } catch {
    throw new CliError(`Cannot read ${path}. ${hint}`);
  }
};

const readCertificate = async (context: CliContext, path?: string): Promise<string> =>
  (await readRequired(path ?? certificatePaths(context.stateDir).certificate, 'Run `pnpm cli diploma-cert` first.')).toString(
    'utf8',
  );

export const diplomaCert: Command = {
  name: 'diploma-cert',
  description: 'Issuer: create the university signing certificate (once)',
  run: (_args, context, io) =>
    withContainer(context, async ({ issuer }) => {
      const paths = certificatePaths(context.stateDir);
      if (!(await ensureCertificate(context.stateDir, issuer))) throw new CliError(`Certificate already exists: ${paths.p12}`);
      printJson(io, { certificate: paths.certificate, privateBundle: paths.p12 });
      return 0;
    }),
};

export const diplomaIssue: Command = {
  name: 'diploma-issue',
  description: 'Issuer: publish a signed PDF diploma: --credential-id [--out]',
  run: (args, context, io) =>
    withContainer(context, async ({ issuers }) => {
      const id = asCredentialId(requireFlag(args, 'credential-id'));
      const p12 = await readRequired(certificatePaths(context.stateDir).p12, 'Run `pnpm cli diploma-cert` first.');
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
      const fields = diplomaFields(signed);
      printJson(io, { valid: true, issuer: issuer.name, ...fields, gpa: fields.gpa / 100 });
      return 0;
    }),
};
