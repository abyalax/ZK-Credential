import { type TestResult, writeTestResults } from '../support/report/index.js';

interface RecordTestResult {
  testId: string;
  passed: boolean;
  durationMs?: number;
  error?: string;
  metadata?: Record<string, unknown>;
}

export const createTestRecorder = (suite: string, metadata?: Record<string, unknown>) => {
  const results: TestResult[] = [];

  const record = ({ testId, passed, durationMs, error, metadata: testMetadata }: RecordTestResult): void => {
    results.push({
      testId,
      status: passed ? 'passed' : 'failed',
      durationMs,
      error: passed ? undefined : error,
      metadata: testMetadata,
    });
  };

  const flush = () => writeTestResults(suite, results, metadata);

  return { results, record, flush };
};
