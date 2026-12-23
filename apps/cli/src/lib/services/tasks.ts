import { killTree, spawnScript, treeGone } from './process-tree.js';

export interface Task {
  readonly name: string;
  readonly description: string;
  /** package.json scripts, run in order; the first failure stops the task. */
  readonly scripts: readonly string[];
  /** Set when the task overwrites something the user may want to keep. */
  readonly confirm?: string;
}

export const TASKS: readonly Task[] = [
  { name: 'setup-zk', description: 'Compile circuits and run the Groth16 setup', scripts: ['setup:zk'] },
  {
    name: 'deploy',
    description: 'Sync verifier, build and deploy contracts (needs chain)',
    scripts: ['chain:sync', 'chain:build', 'chain:deploy'],
    confirm: 'This overwrites CHAIN_RPC_URL, ISSUER_REGISTRY_ADDRESS, and CREDENTIAL_VERIFIER_ADDRESS in .env. Continue?',
  },
  {
    name: 'issuer-key',
    description: 'Generate a new issuer key into .env',
    scripts: ['generate:issuer-key'],
    confirm: 'This overwrites ISSUER_PRIVATE_KEY in .env. Continue?',
  },
  {
    name: 'auth-secret',
    description: 'Generate a random JWT secret into .env',
    scripts: ['generate:auth-secret'],
    confirm: 'This overwrites ZK_JWT_SECRET in .env. Continue?',
  },
];

/** Returns the exit code; aborting `signal` kills the current script and its children. */
export const runScripts = async (scripts: readonly string[], signal?: AbortSignal): Promise<number> => {
  for (const script of scripts) {
    if (signal?.aborted) return 130;
    const child = spawnScript(script, 'inherit');
    const abort = (): void => killTree(child);
    signal?.addEventListener('abort', abort, { once: true });
    const code = await new Promise<number>((resolve) => {
      child.once('error', () => resolve(1));
      child.once('close', (exit) => resolve(exit ?? 130));
    });
    signal?.removeEventListener('abort', abort);
    // A cancelled script's children may still be writing output.
    if (signal?.aborted) await treeGone(child);
    if (code !== 0) return code;
  }
  return 0;
};
