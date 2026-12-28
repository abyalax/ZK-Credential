/**
 * Utilities for writing test results to files, similar to experiment reports.
 * Used by test:security and test:chain to persist test outcomes.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import { generateTimestamp } from '../../experiments/results-utils.js';

export interface TestResult {
  readonly testId: string;
  readonly status: 'passed' | 'failed' | 'skipped';
  readonly durationMs?: number;
  readonly error?: string;
  readonly metadata?: Record<string, unknown>;
}

export interface TestReport {
  readonly testSuite: string;
  readonly generatedAt: string;
  readonly environment: {
    readonly node: string;
    readonly platform: string;
    readonly arch: string;
  };
  readonly summary: {
    readonly total: number;
    readonly passed: number;
    readonly failed: number;
    readonly skipped: number;
  };
  readonly results: readonly TestResult[];
}

/**
 * Resolves the test results directory path for a given test suite.
 * Structure: experiments/results/{timestamp}/tests/{suite}/
 */
export const resolveTestResultsPath = (timestamp: string, suite: string): string => {
  return `${REPOSITORY_ROOT}/experiments/results/${timestamp}/tests/${suite}`;
};

/**
 * Writes test results to JSON and CSV files.
 */
export const writeTestResults = async (
  suite: string,
  results: TestResult[],
  metadata?: Record<string, unknown>,
): Promise<TestReport> => {
  const timestamp = generateTimestamp();
  const resultsDir = resolveTestResultsPath(timestamp, suite);
  await mkdir(resultsDir, { recursive: true });

  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;

  const report: TestReport = {
    testSuite: suite,
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
    },
    summary: {
      total: results.length,
      passed,
      failed,
      skipped,
    },
    results,
  };

  // Add custom metadata if provided
  if (metadata) {
    (report as TestReport & { metadata: Record<string, unknown> }).metadata = metadata;
  }

  const csvHeader = ['test_id', 'status', 'duration_ms', 'error', 'metadata'];
  const csvRows = results.map((r) => [
    r.testId,
    r.status,
    r.durationMs ?? '',
    r.error ?? '',
    r.metadata ? JSON.stringify(r.metadata) : '',
  ]);

  const csvContent = [csvHeader.join(','), ...csvRows.map((row) => row.join(','))].join('\n') + '\n';

  const fileName = suite.replace(/\s+/g, '-').toLowerCase();

  await Promise.all([
    writeFile(join(resultsDir, `${fileName}.json`), `${JSON.stringify(report, null, 2)}\n`),
    writeFile(join(resultsDir, `${fileName}.csv`), csvContent),
  ]);

  console.log(`\nTest results written to: experiments/results/${timestamp}/tests/${suite}/`);
  console.log(`  - ${fileName}.json`);
  console.log(`  - ${fileName}.csv`);
  console.log(`Summary: ${passed} passed, ${failed} failed, ${skipped} skipped`);

  return report;
};
