/**
 * P6.2: benchmark harness. Runs every configuration in its own child process, one at a time, in
 * interleaved rounds with a seeded shuffle of the order (default 3 rounds x 10 runs, 5 warm-up per
 * process), and writes structured results to experiments/results/.
 *
 * Usage: pnpm experiment:p6 [--runs=30] [--warmup=5] [--rounds=3] [--seed=N] [--no-gas] [--allow-features] [A B1 B2 B3 B4 SD]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import { loadFeatures } from '@zk-credential/server/src/composition/features.js';
import { CONFIGURATION_IDS, CONFIGURATIONS, findConfiguration } from '../configurations/index.js';
import { generateTimestamp, resolveResultsPath } from '../results-utils.js';
import { describeEnvironment } from './environment.js';
import { type GasReport, measureProposedModelGas } from './gas.js';
import { executePlan, type InterleavedPlan, planRounds } from './isolated.js';
import { summarize } from './stats.js';
import type { WorkerResult } from './worker.js';

const log = (message: string): void => {
  process.stdout.write(`${message}\n`);
};

const numberFlag = (args: readonly string[], name: string, fallback: number): number => {
  const raw = args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
  const value = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} must be a positive integer`);
  return value;
};

const csv = (header: readonly string[], rows: readonly (readonly (string | number)[])[]): string => {
  const joinedRows = [header, ...rows].map((row) => row.join(',')).join('\n');
  return `${joinedRows}\n`;
};

const round = (value: number, digits = 3): number => Number(value.toFixed(digits));

interface BenchmarkOptions {
  runs: number;
  warmup: number;
  rounds: number;
  seed: number;
  requested: string[];
  allowFeatures: boolean;
}

const parseArguments = (args: string[]): BenchmarkOptions => ({
  runs: numberFlag(args, 'runs', 30),
  warmup: numberFlag(args, 'warmup', 5),
  rounds: numberFlag(args, 'rounds', 3),
  seed: numberFlag(args, 'seed', Date.now() % 2 ** 31),
  requested: args.filter((arg) => !arg.startsWith('--')),
  allowFeatures: args.includes('--allow-features'),
});

const resolveConfigurations = (requested: string[]): string[] =>
  requested.length > 0 ? requested.map((id) => findConfiguration(id).id) : [...CONFIGURATION_IDS];

const resolveGasReport = async (args: string[]): Promise<{ gas: GasReport; mode: 'with-gas' | 'no-gas' }> => {
  const noGas = args.includes('--no-gas');
  let gas: GasReport;
  if (noGas) {
    gas = {
      status: 'unavailable',
      verifyCredentialGas: null,
      note: 'Skipped (--no-gas)',
    };
  } else {
    gas = await measureProposedModelGas();
  }

  const gasInfo = gas.verifyCredentialGas === null ? '' : ` (${gas.verifyCredentialGas})`;
  log(`gas: ${gas.status}${gasInfo}`);

  return { gas, mode: noGas ? 'no-gas' : 'with-gas' };
};

const buildSummary = (results: WorkerResult[], gas: GasReport) => {
  return results.map((result) => {
    const configuration = findConfiguration(result.configuration);

    return {
      configuration: configuration.id,
      label: configuration.label,
      constraints: result.constraints,
      proofBytes: result.proofBytes,
      payloadBytes: result.payloadBytes,
      peakRssMb: result.peakRssMb,
      rssBeforeSetupMb: result.rssBeforeSetupMb,
      attributesRevealed: configuration.attributesRevealed,
      issue: summarize(result.issueMs),
      prove: summarize(result.proveMs),
      verify: summarize(result.verifyMs),
      gas: configuration.id === 'B4' ? gas.verifyCredentialGas : null,
    };
  });
};

const buildReport = (reportParams: {
  runs: number;
  warmup: number;
  plan: InterleavedPlan;
  gas: GasReport;
  mode: 'with-gas' | 'no-gas';
  summary: ReturnType<typeof buildSummary>;
  results: WorkerResult[];
  features: unknown;
}) => ({
  experiment: 'P6 performance evaluation and ablation',
  generatedAt: new Date().toISOString(),
  mode: reportParams.mode,
  protocol: {
    runs: reportParams.runs,
    warmup: reportParams.warmup,
    rounds: reportParams.plan.rounds,
    runsPerRound: reportParams.plan.runsPerRound,
    seed: reportParams.plan.seed,
    order: reportParams.plan.order,
    isolation: 'one child process per configuration per round, run one at a time',
  },
  environment: describeEnvironment(reportParams.features as never),
  gas: reportParams.gas,
  summary: reportParams.summary,
  raw: reportParams.results,
});

type BenchmarkReport = ReturnType<typeof buildReport>;
type BenchmarkSummary = ReturnType<typeof buildSummary>;

const SUMMARY_HEADERS = [
  'configuration',
  'constraints',
  'proof_bytes',
  'payload_bytes',
  'peak_rss_mb',
  'prove_mean_ms',
  'prove_median_ms',
  'prove_std_ms',
  'verify_mean_ms',
  'verify_median_ms',
  'verify_std_ms',
  'gas',
  'issue_mean_ms',
  'issue_median_ms',
  'attributes_revealed',
];

const RAW_HEADERS = ['configuration', 'run', 'round', 'issue_ms', 'prove_ms', 'verify_ms'];

const getFileSuffix = (report: BenchmarkReport): string => (report.mode === 'no-gas' ? '-nogas' : '');

const getGasFolder = (report: BenchmarkReport): string => (report.mode === 'no-gas' ? 'no-gas' : 'gas');

const buildReportJson = (report: BenchmarkReport): string => `${JSON.stringify(report, null, 2)}\n`;

const buildSummaryCsv = (summary: BenchmarkSummary): string =>
  csv(
    SUMMARY_HEADERS,
    summary.map((row) => [
      row.configuration,
      row.constraints ?? '',
      row.proofBytes,
      row.payloadBytes,
      row.peakRssMb,
      round(row.prove.mean),
      round(row.prove.median),
      round(row.prove.std),
      round(row.verify.mean),
      round(row.verify.median),
      round(row.verify.std),
      row.gas ?? '',
      round(row.issue.mean),
      round(row.issue.median),
      row.attributesRevealed,
    ]),
  );

const buildRawCsv = (results: WorkerResult[]): string =>
  csv(
    RAW_HEADERS,
    results.flatMap((result) =>
      result.proveMs.map((prove, index) => [
        result.configuration,
        index + 1,
        result.round?.[index] ?? 1,
        round(result.issueMs[index] ?? 0),
        round(prove),
        round(result.verifyMs[index] ?? 0),
      ]),
    ),
  );

const getOutputFiles = (report: BenchmarkReport) => {
  const suffix = getFileSuffix(report);
  return {
    report: `p6-benchmark${suffix}.json`,
    summary: `p6-benchmark-summary${suffix}.csv`,
    raw: `p6-benchmark-raw${suffix}.csv`,
  };
};

const writeBenchmarkResults = async (
  report: BenchmarkReport,
  summary: BenchmarkSummary,
  results: WorkerResult[],
): Promise<void> => {
  const timestamp = generateTimestamp();
  const resultsDir = resolveResultsPath(REPOSITORY_ROOT, timestamp, report.mode);
  await mkdir(resultsDir, { recursive: true });

  const files = getOutputFiles(report);

  await Promise.all([
    writeFile(join(resultsDir, files.report), buildReportJson(report)),
    writeFile(join(resultsDir, files.summary), buildSummaryCsv(summary)),
    writeFile(join(resultsDir, files.raw), buildRawCsv(results)),
  ]);

  const basePath = `experiments/results/${timestamp}/${getGasFolder(report)}/${files.report.replace('.json', '')}*.{json,csv}`;
  log(`wrote ${CONFIGURATIONS.length > 0 ? basePath : ''}`);
};

const main = async (): Promise<void> => {
  const options = parseArguments(process.argv.slice(2));
  const ids = resolveConfigurations(options.requested);

  const plan = planRounds(ids, options.runs, options.rounds, options.seed);
  const results = await executePlan({ plan, warmup: options.warmup, log, allowFeatures: options.allowFeatures });

  const { gas, mode } = await resolveGasReport(process.argv.slice(2));
  const summary = buildSummary(results, gas);

  // G3: Record features in the environment section
  const envForFeatures = options.allowFeatures
    ? process.env
    : { ...process.env, ZK_FEATURES: 'profile:core', ZK_FEATURES_FILE: '' };
  const { features } = loadFeatures(envForFeatures);

  const report = buildReport({
    runs: options.runs,
    warmup: options.warmup,
    plan,
    gas,
    mode,
    summary,
    results,
    features,
  });

  await writeBenchmarkResults(report, summary, results);
};

await main();
