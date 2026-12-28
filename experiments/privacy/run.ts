/**
 * P10: how much does a verifier learn about the GPA from adaptive threshold requests, and what does
 * the holder-side disclosure control cost in usable thresholds? Pure and deterministic: no proofs, no
 * chain, finishes in seconds. Usage: `pnpm experiment:privacy`.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import { generateTimestamp, resolvePrivacyPath } from '../results-utils.js';
import { type LeakageRow, measurePolicy, POLICY_GRID } from './leakage.js';

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const fixed = (value: number, digits = 2) => value.toFixed(digits);
const gpaLabel = (scaled: number) => (scaled / 100).toFixed(2);

const header = [
  'threshold_step',
  'min_anonymity_set',
  'exactly_identified',
  'mean_final_set',
  'min_final_set',
  'mean_leaked_bits',
  'max_answered_requests',
  'clairvoyant_min_set',
  'usable_first_request',
  'common_thresholds_served',
] as const;

const csvRow = (row: LeakageRow): string =>
  [
    row.thresholdStep,
    row.minAnonymitySet,
    fixed(row.exactlyIdentified, 4),
    fixed(row.meanFinalSet),
    row.minFinalSet,
    fixed(row.meanLeakedBits, 3),
    row.maxAnsweredRequests,
    row.clairvoyantMinSet,
    fixed(row.usableFirstRequest, 4),
    row.commonThresholdsServed.map(gpaLabel).join(' '),
  ].join(',');

const markdown = (rows: readonly LeakageRow[]): string =>
  [
    '| Step | Min set | Exactly identified (bisection) | Mean final set | Min final set | Leaked bits | Max requests | Clairvoyant min set | Usable 1st request | Common thresholds served |',
    '| ---- | ------- | ------------------------------ | -------------- | ------------- | ----------- | ------------ | ------------------- | ------------------ | ------------------------ |',
    ...rows.map(
      (row) =>
        `| ${row.thresholdStep} | ${row.minAnonymitySet} | ${pct(row.exactlyIdentified)} | ${fixed(row.meanFinalSet, 1)} | ${row.minFinalSet} | ${fixed(row.meanLeakedBits)} | ${row.maxAnsweredRequests} | ${row.clairvoyantMinSet} | ${pct(row.usableFirstRequest)} | ${row.commonThresholdsServed.map(gpaLabel).join(', ') || '-'} |`,
    ),
  ].join('\n');

const main = async (): Promise<void> => {
  const rows = POLICY_GRID.map(measurePolicy);
  const timestamp = generateTimestamp();
  const resultsDir = resolvePrivacyPath(REPOSITORY_ROOT, timestamp);
  await mkdir(resultsDir, { recursive: true });

  const report = {
    experiment: 'P10 threshold-leakage analysis',
    generatedAt: new Date().toISOString(),
    environment: { node: process.version, platform: process.platform, arch: process.arch },
    results: rows,
  };

  await Promise.all([
    writeFile(join(resultsDir, 'p10-threshold-leakage.json'), `${JSON.stringify(report, null, 2)}\n`),
    writeFile(join(resultsDir, 'p10-threshold-leakage.csv'), `${header.join(',')}\n${rows.map(csvRow).join('\n')}\n`),
    writeFile(join(resultsDir, 'p10-threshold-leakage.md'), `${markdown(rows)}\n`),
  ]);

  console.log(markdown(rows));
  console.log(`\nWrote experiments/results/${timestamp}/privacy/p10-threshold-leakage.*`);
};

await main();
