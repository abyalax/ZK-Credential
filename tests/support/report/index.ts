import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';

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

export { buildTestReport } from './build-test-report.js';
export { logTestResults } from './log-test-results.js';
export { serializeTestReport, serializeTestResultsCsv } from './serialize-test-results.js';
export { writeTestResultFiles } from './write-test-result-files.js';
export { writeTestResults } from './write-test-results.js';
