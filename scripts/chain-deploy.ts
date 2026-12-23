/**
 * Deploys IssuerRegistry, Groth16Verifier and CredentialVerifier to the local node.
 * Prerequisites: `pnpm chain:node` running, and `pnpm setup:zk && pnpm chain:sync && pnpm chain:build`.
 *
 * Usage: pnpm chain:deploy
 * Env:   CHAIN_RPC_URL (default http://127.0.0.1:8545)
 *        REGISTRY_OWNER_PRIVATE_KEY (default: Hardhat dev account #0, local use only)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  createLocalPublicClient,
  createLocalWalletClient,
  DEFAULT_LOCAL_RPC_URL,
  deployCredentialVerifierStack,
  HARDHAT_DEV_PRIVATE_KEY,
} from '@zk-credential/proof-system/src/chain/index.js';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import type { Hex } from 'viem';
import { updateEnvKey } from './utils/env.js';
import { runMain } from './utils/run-main.js';

const main = async (): Promise<void> => {
  const rpcUrl = process.env.CHAIN_RPC_URL || DEFAULT_LOCAL_RPC_URL;
  const ownerKey = (process.env.REGISTRY_OWNER_PRIVATE_KEY || HARDHAT_DEV_PRIVATE_KEY) as Hex;

  const deployed = await deployCredentialVerifierStack({
    publicClient: createLocalPublicClient(rpcUrl),
    walletClient: createLocalWalletClient(ownerKey, rpcUrl),
  });

  const directory = join(REPOSITORY_ROOT, 'contracts', 'deployments');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'localhost.json'), `${JSON.stringify(deployed, null, 2)}\n`);

  // Auto-update .env with deployed addresses
  await updateEnvKey('CHAIN_RPC_URL', rpcUrl);
  await updateEnvKey('ISSUER_REGISTRY_ADDRESS', deployed.issuerRegistry);
  await updateEnvKey('CREDENTIAL_VERIFIER_ADDRESS', deployed.credentialVerifier);

  process.stdout.write(
    [
      'Deployed. Updated .env with:',
      `CHAIN_RPC_URL=${rpcUrl}`,
      `ISSUER_REGISTRY_ADDRESS=${deployed.issuerRegistry}`,
      `CREDENTIAL_VERIFIER_ADDRESS=${deployed.credentialVerifier}`,
      '',
    ].join('\n'),
  );
};

await runMain(main);
