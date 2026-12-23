/**
 * Measures one configuration in its own process, so `maxRSS` is the peak memory of that
 * configuration alone. Prints a single JSON line prefixed with RESULT_PREFIX.
 *
 * Usage: node --import tsx experiments/benchmarks/worker.ts <args-file-path>
 */
import { pathToFileURL } from 'node:url';
import { enabledFeatures, type FeatureSet, profileOf } from '@zk-credential/core/src/domain/index.js';
import { loadFeatures } from '@zk-credential/server/src/composition/features.js';
import { findConfiguration } from '../configurations/index.js';
import { createRunner } from '../configurations/runner.js';

export const RESULT_PREFIX = 'P6_RESULT ';

const toMb = (bytes: number): number => Math.round((bytes / 1024 ** 2) * 10) / 10;

/**
 * Asserts that the feature profile is core (all optional flags off).
 * Throws with MEASUREMENT_PROFILE_VIOLATION if any optional flag is enabled.
 * This is called before warm-up to ensure the measured loop is not confounded.
 */
const assertCoreProfile = (features: FeatureSet, allowFeatures: boolean): void => {
  if (allowFeatures) return;
  const profile = profileOf(features);
  if (profile !== 'core') {
    const enabled = enabledFeatures(features).join(', ');
    throw new Error(
      `MEASUREMENT_PROFILE_VIOLATION: core profile required but profile is "${profile}" with enabled features: ${enabled}. Use --allow-features for control experiments.`,
    );
  }
};

export interface WorkerResult {
  configuration: string;
  runs: number;
  warmup: number;
  constraints: number | null;
  proofBytes: number;
  payloadBytes: number;
  rssBeforeSetupMb: number;
  peakRssMb: number;
  issueMs: number[];
  proveMs: number[];
  verifyMs: number[];
  /** 1-based round of each sample; absent in reports written before interleaved rounds existed. */
  round?: number[];
  /** Feature profile and enabled flags, added in P11.6 for G3 (auditable results). */
  features: {
    profile: string;
    enabled: readonly string[];
  };
}

export const runWorker = async (id: string, runs: number, warmup: number, allowFeatures = false): Promise<WorkerResult> => {
  const configuration = findConfiguration(id);
  const rssBeforeSetupMb = toMb(process.memoryUsage().rss);

  // G3: Assert core profile before warm-up (outside the measured loop)
  const { features } = loadFeatures(process.env);
  assertCoreProfile(features, allowFeatures);

  const runner = await createRunner(configuration);
  const issueMs: number[] = [];
  const proveMs: number[] = [];
  const verifyMs: number[] = [];
  let sizes = { proofBytes: 0, payloadBytes: 0 };

  try {
    const processIteration = async (index: number): Promise<void> => {
      if (index >= warmup + runs) return;
      const issueStart = performance.now();
      await runner.issue();
      const proveStart = performance.now();
      const presentation = await runner.prove();
      const verifyStart = performance.now();
      const accepted = await runner.verify(presentation);
      const verifyEnd = performance.now();
      if (!accepted) throw new Error(`Configuration ${id} rejected its own honest presentation`);
      sizes = { proofBytes: presentation.proofBytes, payloadBytes: presentation.payloadBytes };
      if (index >= warmup) {
        issueMs.push(proveStart - issueStart);
        proveMs.push(verifyStart - proveStart);
        verifyMs.push(verifyEnd - verifyStart);
      }
      await processIteration(index + 1);
    };
    await processIteration(0);
  } finally {
    await runner.close();
  }

  return {
    configuration: id,
    runs,
    warmup,
    constraints: runner.constraints ?? null,
    ...sizes,
    rssBeforeSetupMb,
    peakRssMb: toMb(process.resourceUsage().maxRSS * 1024),
    issueMs,
    proveMs,
    verifyMs,
    features: {
      profile: profileOf(features),
      enabled: enabledFeatures(features),
    },
  };
};

/** Child-process entry used by `isolated.ts`: `worker.ts <id> <runs> <warmup> [allow-features]`. */
const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const [id, runs, warmup, allowFeatures] = process.argv.slice(2);
  if (!(id && runs && warmup)) throw new Error('Usage: worker.ts <configuration> <runs> <warmup> [allow-features]');
  const result = await runWorker(id, Number(runs), Number(warmup), allowFeatures === 'true');
  process.stdout.write(`${RESULT_PREFIX}${JSON.stringify(result)}\n`, () => process.exit(0));
}
