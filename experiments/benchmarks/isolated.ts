/**
 * Runs the benchmark worker in its own child process and orchestrates interleaved rounds.
 *
 * Why not call `runWorker` in-process: every configuration would then share one heap, one JIT
 * state and one `maxRSS`, so the peak-memory column would be a running maximum (B3 and B4 both
 * showed 849.2 MB in the 2026-11-22 run) and earlier configurations would warm or fragment memory
 * for later ones. Why not run them concurrently: they would compete for the same cores.
 */
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import { mulberry32, percentile } from './stats.js';
import { RESULT_PREFIX, type WorkerResult } from './worker.js';

const execFileAsync = promisify(execFile);
const WORKER = join(REPOSITORY_ROOT, 'experiments', 'benchmarks', 'worker.ts');

/** One configuration, one fresh Node process, no other configuration running at the same time. */
export const runIsolated = async (id: string, runs: number, warmup: number, allowFeatures = false): Promise<WorkerResult> => {
  const env = allowFeatures
    ? process.env
    : { ...process.env, ZK_FEATURES: 'profile:core', ZK_FEATURES_FILE: '' };
  const { stdout } = await execFileAsync(
    process.execPath,
    ['--import', 'tsx', WORKER, id, String(runs), String(warmup), String(allowFeatures)],
    {
      cwd: REPOSITORY_ROOT,
      env,
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const line = stdout.split('\n').find((candidate) => candidate.startsWith(RESULT_PREFIX));
  if (!line) throw new Error(`Worker for ${id} printed no result:\n${stdout}`);
  return JSON.parse(line.slice(RESULT_PREFIX.length)) as WorkerResult;
};

/** Fisher-Yates with a seeded generator, so a recorded seed reproduces the order. */
export const shuffled = <T>(items: readonly T[], seed: number): T[] => {
  const random = mulberry32(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
};

const median = (values: readonly number[]): number =>
  percentile(
    [...values].sort((a, b) => a - b),
    0.5,
  );

/**
 * Concatenates the per-round results of one configuration in round order and tags every sample with
 * its round. Peak memory is the median of the per-process peaks.
 */
export const mergeRounds = (rounds: readonly WorkerResult[]): WorkerResult => {
  const first = rounds[0];
  if (!first) throw new RangeError('Cannot merge zero rounds');
  return {
    ...first,
    runs: rounds.reduce((sum, round) => sum + round.runs, 0),
    rssBeforeSetupMb: median(rounds.map((round) => round.rssBeforeSetupMb)),
    peakRssMb: median(rounds.map((round) => round.peakRssMb)),
    issueMs: rounds.flatMap((round) => round.issueMs),
    proveMs: rounds.flatMap((round) => round.proveMs),
    verifyMs: rounds.flatMap((round) => round.verifyMs),
    round: rounds.flatMap((round, index) => round.proveMs.map(() => index + 1)),
  };
};

export interface InterleavedPlan {
  readonly rounds: number;
  readonly runsPerRound: number;
  readonly seed: number;
  /** Configuration order of each round. */
  readonly order: readonly (readonly string[])[];
}

export const planRounds = (ids: readonly string[], runs: number, rounds: number, seed: number): InterleavedPlan => {
  if (runs % rounds !== 0) throw new RangeError(`--runs (${runs}) must be divisible by --rounds (${rounds})`);
  return {
    rounds,
    runsPerRound: runs / rounds,
    seed,
    order: Array.from({ length: rounds }, (_, round) => shuffled(ids, seed + round)),
  };
};

interface ExecutePlanParams {
  plan: InterleavedPlan;
  warmup: number;
  log: (message: string) => void;
  run?: (id: string, runs: number, warmup: number, allowFeatures: boolean) => Promise<WorkerResult>;
  allowFeatures?: boolean;
}

/**
 * Executes the plan one process at a time. Because every round visits every configuration in a
 * shuffled order, a slow phase of the machine hits all configurations alike instead of one block.
 */
export const executePlan = async ({
  plan,
  warmup,
  log,
  run = runIsolated,
  allowFeatures = false,
}: ExecutePlanParams): Promise<WorkerResult[]> => {
  const byConfiguration = new Map<string, WorkerResult[]>();

  const processRound = async (round: number, ids: readonly string[]): Promise<void> => {
    const processSequentially = async (idsToProcess: readonly string[]): Promise<void> => {
      if (idsToProcess.length === 0) return;
      const [id, ...rest] = idsToProcess;
      if (!id) return;
      log(`[round ${round + 1}/${plan.rounds}] ${id}: ${warmup} warm-up + ${plan.runsPerRound} runs`);
      const result = await run(id, plan.runsPerRound, warmup, allowFeatures);
      byConfiguration.set(id, [...(byConfiguration.get(id) ?? []), result]);
      await processSequentially(rest);
    };
    await processSequentially(ids);
  };

  const processAllRounds = async (roundsEntries: readonly (readonly [number, readonly string[]])[]): Promise<void> => {
    if (roundsEntries.length === 0) return;
    const [round, ids] = roundsEntries[0] ?? [undefined, undefined];
    if (round !== undefined && ids) await processRound(round, ids);
    await processAllRounds(roundsEntries.slice(1));
  };

  await processAllRounds(Array.from(plan.order.entries()));

  const firstRound = plan.order[0] ?? [];
  return firstRound.flatMap((id) => {
    const rounds = byConfiguration.get(id);
    return rounds ? [mergeRounds(rounds)] : [];
  });
};
