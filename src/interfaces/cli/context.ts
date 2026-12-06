import { join } from 'node:path';
import { makeListChallenges, makeListCredentials } from '../../application/index.js';
import type { FeatureSet } from '../../domain/feature/index.js';
import { defaultFeatureSet } from '../../domain/feature/index.js';
import type { HolderPrivateKey, HolderPublicKey } from '../../domain/index.js';
import { asHolderPrivateKey, asHolderPublicKey } from '../../domain/index.js';
import {
  createFileChallengeStore,
  createFileCredentialRepository,
  createFileDisclosureLedger,
  readJsonFile,
  systemClock,
  writeJsonFile,
} from '../../infrastructure/index.js';
import type { Container } from '../composition/index.js';
import { createContainer, loadConfig, loadDisclosurePolicy, resolveStateDir } from '../composition/index.js';
import { CliError } from './args.js';

export { DEFAULT_STATE_DIR } from '../composition/index.js';

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

/**
 * What the read-only commands need (`credentials`, `challenges`). It is built from the file stores
 * alone: no chain client and no snarkjs worker threads (docs/architecture/cli-first.md, section 9).
 */
export type ReadSlice = Pick<Container, 'listCredentials' | 'listChallenges'>;

/** Everything the commands need from the outside world; tests inject their own. */
export interface CliContext {
  /** Directory for credentials, challenges, holder keys and proofs (gitignored). */
  readonly stateDir: string;
  /** Resolved feature set; commands use this to check if their feature is enabled. */
  readonly features: FeatureSet;
  readonly openContainer: () => Promise<Container>;
  /** Light slice for read-only commands; never starts the container. */
  readonly openReadSlice: () => ReadSlice;
  /** Runs the benchmark harness with the given arguments and returns its exit code. */
  readonly runBench: (args: readonly string[]) => Promise<number>;
}

export const statePath = (context: CliContext, name: string): string => join(context.stateDir, name);

export const createDefaultContext = (
  env: Readonly<Record<string, string | undefined>>,
  runBench: CliContext['runBench'],
): CliContext => {
  const stateDir = resolveStateDir(env);
  return {
    stateDir,
    features: defaultFeatureSet(),
    runBench,
    openReadSlice: () => ({
      listCredentials: makeListCredentials({ credentials: createFileCredentialRepository(join(stateDir, 'credentials.json')) }),
      listChallenges: makeListChallenges({
        challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
        clock: systemClock,
      }),
    }),
    openContainer: () => {
      const policy = loadDisclosurePolicy(env);
      return createContainer(loadConfig(env), {
        credentials: createFileCredentialRepository(join(stateDir, 'credentials.json')),
        challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
        ...(policy ? { disclosure: { policy, ledger: createFileDisclosureLedger(join(stateDir, 'disclosure.json')) } } : {}),
      });
    },
  };
};

/** Opens the container for one command and always releases snarkjs' worker threads. */
export const withContainer = async <T>(context: CliContext, task: (container: Container) => Promise<T>): Promise<T> => {
  const container = await context.openContainer();
  try {
    return await task(container);
  } finally {
    await container.close();
  }
};

export interface HolderKeyFile {
  readonly publicKey: HolderPublicKey;
  readonly privateKey: HolderPrivateKey;
}

const HOLDER_KEY_FILE = 'holder.json';

export const saveHolderKeys = (context: CliContext, keys: HolderKeyFile): Promise<void> =>
  writeJsonFile(statePath(context, HOLDER_KEY_FILE), keys);

export const loadHolderKeys = async (context: CliContext): Promise<HolderKeyFile> => {
  const stored = await readJsonFile<{ publicKey?: string; privateKey?: string } | undefined>(
    statePath(context, HOLDER_KEY_FILE),
    undefined,
  );
  if (!(stored?.publicKey && stored.privateKey)) throw new CliError('No holder key found. Run `pnpm cli keygen` first.');
  return {
    publicKey: asHolderPublicKey(stored.publicKey),
    privateKey: asHolderPrivateKey(stored.privateKey),
  };
};

export const printJson = (io: CliIo, value: unknown): void => io.stdout(JSON.stringify(value, null, 2));
