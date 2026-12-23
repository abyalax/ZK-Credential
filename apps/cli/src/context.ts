import { join } from 'node:path';
import { inspect } from 'node:util';
import { makeListChallenges, makeListCredentials } from '@zk-credential/core/src/application/index.js';
import type { FeatureSet } from '@zk-credential/core/src/domain/feature/index.js';
import type { HolderPrivateKey, HolderPublicKey } from '@zk-credential/core/src/domain/index.js';
import { asHolderPrivateKey, asHolderPublicKey } from '@zk-credential/core/src/domain/index.js';
import type { Container, IdentityContainer } from '@zk-credential/server/src/composition/index.js';
import {
  createContainer,
  createIdentityContainer,
  loadConfig,
  loadFeatures,
  loadIdentityConfig,
  resolveStateDir,
} from '@zk-credential/server/src/composition/index.js';
import {
  createFileChallengeStore,
  createFileCredentialRepository,
  createFileDisclosureLedger,
  readJsonFile,
  systemClock,
  writeJsonFile,
} from '@zk-credential/server/src/infrastructure.js';
import { CliError } from './args.js';

export { DEFAULT_STATE_DIR } from '@zk-credential/server/src/composition/index.js';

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
  /** Opens the identity container only (no chain client or snarkjs). Returns undefined if auth is disabled. */
  readonly openIdentityContainer: () => Promise<IdentityContainer | undefined>;
  /** Runs the benchmark harness with the given arguments and returns its exit code. */
  readonly runBench: (args: readonly string[]) => Promise<number>;
}

/** Read-only slice backed by the state files; shared by the CLI and its end-to-end tests. */
export const createFileReadSlice = (stateDir: string): ReadSlice => ({
  listCredentials: makeListCredentials({ credentials: createFileCredentialRepository(join(stateDir, 'credentials.json')) }),
  listChallenges: makeListChallenges({
    challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
    clock: systemClock,
  }),
});

export const statePath = (context: CliContext, name: string): string => join(context.stateDir, name);

export const createDefaultContext = (
  env: Readonly<Record<string, string | undefined>>,
  runBench: CliContext['runBench'],
  warn: (text: string) => void = () => undefined,
): CliContext => {
  const stateDir = resolveStateDir(env);
  // Resolved once, before any command runs: a corrupted file or a typo in ZK_FEATURES fails fast.
  const { features, disclosurePolicy, warnings } = loadFeatures(env);
  for (const warning of warnings) warn(warning);
  return {
    stateDir,
    features,
    runBench,
    openReadSlice: () => createFileReadSlice(stateDir),
    openContainer: () =>
      createContainer(loadConfig(env), undefined, {
        features,
        credentials: createFileCredentialRepository(join(stateDir, 'credentials.json')),
        challenges: createFileChallengeStore(join(stateDir, 'challenges.json')),
        ...(disclosurePolicy
          ? { disclosure: { policy: disclosurePolicy, ledger: createFileDisclosureLedger(join(stateDir, 'disclosure.json')) } }
          : {}),
      }),
    openIdentityContainer: async () => {
      try {
        const identityConfig = loadIdentityConfig(env);
        return createIdentityContainer(identityConfig);
      } catch {
        // If auth is disabled or config is missing, return undefined
        return;
      }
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

/** Opens the identity container for one command and always closes the database connection. */
export const withIdentityContainer = async <T>(
  context: CliContext,
  task: (identity: IdentityContainer) => Promise<T>,
): Promise<T> => {
  const identity = await context.openIdentityContainer();
  if (!identity) throw new CliError('Identity feature is not enabled. Set ZK_JWT_SECRET and enable the auth feature.');
  try {
    return await task(identity);
  } finally {
    identity.close();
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

export const printJson = (io: CliIo, value: unknown): void => {
  const out = process.stdout.isTTY
    ? inspect(value, { colors: true, depth: null, compact: false })
    : JSON.stringify(value, null, 2);
  io.stdout(`${out}\n`);
};
