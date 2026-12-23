import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isEnabled } from '@zk-credential/core/src/domain/index.js';
import { createContainer, createDiplomaServices, loadConfig, loadFeatures, resolveStateDir } from '../composition/index.js';
import {
  createFileChallengeStore,
  createFileCredentialRepository,
  createFileHolderKeyring,
  loadP6GasReference,
  REPOSITORY_ROOT,
} from '../infrastructure.js';
import { loadHttpConfig } from './config.js';
import { formatFeatureBanner } from './feature-banner.js';
import { startHttpServer } from './server.js';

// Node >= 22.13: load .env (contract addresses, issuer key) when present; real env vars win.
const envFile = join(REPOSITORY_ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Same state files as the CLI, so `pnpm cli` and the UI act as the same holder and see the same credentials.
const stateDir = resolveStateDir(process.env);
// Gas on the Contract node is the P6 figure, not a per-run measurement (docs/architecture/ui-simulation.md).
const gasReference = loadP6GasReference();
console.log(
  gasReference
    ? `Gas reference (P6 run ${gasReference.runId}): ${gasReference.verifyCredentialGas}`
    : 'Gas reference: none (no P6 run with gas under experiments/results; run pnpm experiment:p6)',
);

// Resolved once per process; a corrupted file or an invalid ZK_FEATURES stops the server before it listens.
const { features, warnings } = loadFeatures(process.env);
for (const warning of warnings) console.error(warning);

const httpConfig = loadHttpConfig(process.env);
const credentials = createFileCredentialRepository(join(stateDir, 'credentials.json'));
const container = await createContainer(loadConfig(process.env), httpConfig.identity, {
  features,
  ...(gasReference ? { verifyCredentialGas: gasReference.verifyCredentialGas } : {}),
  credentials,
  challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
  holderKeyring: createFileHolderKeyring(join(stateDir, 'holder.json')),
});

const diplomas = createDiplomaServices({ stateDir, issuer: container.issuer, issuers: container.issuers, credentials });
const server = await startHttpServer(
  { services: { ...container, diplomas }, features, identityConfig: httpConfig.identity },
  httpConfig,
);
console.log(`ZK-Credential API on ${server.url}`);
console.log(formatFeatureBanner(features));
if (isEnabled(features, 'api-docs')) console.log(`API docs (Scalar): ${server.url}/api/docs`);

let stopping = false;
const shutdown = async (): Promise<void> => {
  if (stopping) return;
  stopping = true;
  await server.close();
  // Stops snarkjs' worker threads so the process can exit.
  await container.close();
};
const stop = (): void => {
  shutdown().catch((error: unknown) => {
    console.error('Shutdown failed', error);
    process.exitCode = 1;
  });
};
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, stop);
