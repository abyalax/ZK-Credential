/**
 * P5.2: runs every attack scenario against every circuit variant (configuration) with real
 * proofs, then writes structured results to experiments/results/.
 *
 * Usage: pnpm experiment:p5 [variant ...]   (needs `pnpm setup:zk`; the script runs it first)
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import { generateTimestamp, resolveScenariosPath } from '../results-utils.js';
import { SCENARIOS } from './catalog.js';
import { createScenarioContext } from './context.js';
import { resultsToCsv, summarize, summaryToCsv } from './metrics.js';
import { createSdWorld, SD_NOT_APPLICABLE, SD_SCENARIOS } from './sd-jwt.js';
import {
  expectedAcceptance,
  type Outcome,
  SCENARIO_CONFIGURATIONS,
  type ScenarioConfiguration,
  type ScenarioKind,
  type ScenarioResult,
  type VariantName,
} from './types.js';

const log = (message: string): void => {
  process.stdout.write(`${message}\n`);
};

const parseVariants = (args: readonly string[]): readonly ScenarioConfiguration[] => {
  if (args.length === 0) return SCENARIO_CONFIGURATIONS;
  const unknown = args.filter((arg) => !(SCENARIO_CONFIGURATIONS as readonly string[]).includes(arg));
  if (unknown.length > 0) throw new Error(`Unknown configuration(s): ${unknown.join(', ')}`);
  return args as ScenarioConfiguration[];
};

/** SD-JWT baseline (D9): same ids as the catalog where an equivalent attack exists. */
/** Runs scenarios one after another and records each outcome as a result row. */
const runEach = async <
  C,
  S extends { readonly id: string; readonly kind: ScenarioKind; readonly run: (context: C) => Promise<Outcome> },
>(options: {
  readonly scenarios: readonly S[];
  readonly context: C;
  readonly row: (scenario: S) => Pick<ScenarioResult, 'configuration' | 'category' | 'expectedAccepted'>;
  readonly label: string;
  readonly results: ScenarioResult[];
}): Promise<void> => {
  const { scenarios, context, row, label, results } = options;
  for (const scenario of scenarios) {
    const started = performance.now();
    const outcome = await scenario.run(context);
    const durationMs = Math.round(performance.now() - started);
    results.push({
      ...row(scenario),
      scenarioId: scenario.id,
      kind: scenario.kind,
      accepted: outcome.accepted,
      stage: outcome.stage,
      reason: outcome.reason,
      durationMs,
    });
    log(`[${label}] ${scenario.id}: ${outcome.reason} (${durationMs} ms)`);
  }
};

const runSdJwt = async (): Promise<ScenarioResult[]> => {
  const world = createSdWorld();
  const categoryOf = new Map(SCENARIOS.map((scenario) => [scenario.id, scenario.category]));
  const results: ScenarioResult[] = [];

  await runEach({
    scenarios: SD_SCENARIOS,
    context: world,
    row: (scenario) => ({
      configuration: 'SD',
      category: categoryOf.get(scenario.id) ?? 'baseline',
      expectedAccepted: scenario.kind === 'honest',
    }),
    label: 'SD',
    results,
  });
  return results;
};

const runVariant = async (variant: VariantName): Promise<ScenarioResult[]> => {
  const ctx = await createScenarioContext(variant);
  const results: ScenarioResult[] = [];
  try {
    await runEach({
      scenarios: SCENARIOS,
      context: ctx,
      row: (scenario) => ({
        configuration: variant,
        category: scenario.category,
        expectedAccepted: expectedAcceptance(scenario, variant),
      }),
      label: variant,
      results,
    });
  } finally {
    await ctx.close();
  }
  return results;
};

const main = async (): Promise<void> => {
  const variants = parseVariants(process.argv.slice(2));
  const results: ScenarioResult[] = [];

  const processVariants = async (variantList: readonly string[]): Promise<void> => {
    if (variantList.length === 0) return;
    const [variant, ...rest] = variantList;
    if (variant) results.push(...(variant === 'SD' ? await runSdJwt() : await runVariant(variant as VariantName)));
    await processVariants(rest);
  };

  await processVariants(variants);

  const summary = summarize(results);

  const timestamp = generateTimestamp();
  const resultsDir = resolveScenariosPath(REPOSITORY_ROOT, timestamp);
  await mkdir(resultsDir, { recursive: true });

  const report = {
    experiment: 'P5 attack-scenario testing',
    generatedAt: new Date().toISOString(),
    environment: { node: process.version, platform: process.platform, arch: process.arch },
    summary,
    sdJwtNotApplicable: SD_NOT_APPLICABLE,
    results,
  };
  await Promise.all([
    writeFile(join(resultsDir, 'p5-attack-scenarios.json'), `${JSON.stringify(report, null, 2)}\n`),
    writeFile(join(resultsDir, 'p5-attack-scenarios.csv'), resultsToCsv(results)),
    writeFile(join(resultsDir, 'p5-summary.csv'), summaryToCsv(summary)),
  ]);
  log(`wrote experiments/results/${timestamp}/scenarios/p5-attack-scenarios.*`);
  log(summaryToCsv(summary));

  if (summary.some((row) => row.unexpected.length > 0)) {
    process.exitCode = 1;
    log('Some scenarios differ from their expected outcome; see the "unexpected" column.');
  }
};

await main();
