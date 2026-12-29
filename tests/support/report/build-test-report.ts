import { runtimeEnvironment } from '../../../experiments/results-utils.js';
import type { TestReport, TestResult } from './index.js';

export const buildTestReport = (suite: string, results: TestResult[], metadata?: Record<string, unknown>): TestReport => {
  const summary = {
    total: results.length,
    passed: results.filter((r) => r.status === 'passed').length,
    failed: results.filter((r) => r.status === 'failed').length,
    skipped: results.filter((r) => r.status === 'skipped').length,
  };

  return {
    testSuite: suite,
    generatedAt: new Date().toISOString(),
    environment: runtimeEnvironment(),
    summary,
    results,
    ...(metadata ? { metadata } : {}),
  };
};
