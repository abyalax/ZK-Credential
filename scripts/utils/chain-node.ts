import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';

/** Where the background Hardhat node records its PID, so `chain:node:stop` can find it. */
export const PID_FILE = join(REPOSITORY_ROOT, '.chain-node.pid');

/** Starts `pnpm chain:node` with the terminal's stdio and records its PID. */
export const startChainNode = async () => {
  const child = spawn('pnpm', ['chain:node'], {
    stdio: 'inherit',
    shell: process.platform === 'win32', // NOSONAR(S4036): required for Windows pnpm execution
  });
  await writeFile(PID_FILE, String(child.pid), 'utf-8');
  return child;
};
