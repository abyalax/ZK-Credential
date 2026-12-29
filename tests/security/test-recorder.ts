import { afterAll } from 'vitest';
import { TestLifecycle } from '../support/lifecycle.js';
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

/** A lifecycle and recorder for one test file; both are closed and written after its tests. */
export const useRecordedSuite = (suite: string) => {
  const lifecycle = new TestLifecycle();
  const { record, flush } = createTestRecorder(suite);
  afterAll(async () => {
    await lifecycle.close();
    await flush();
  });
  return { lifecycle, record };
};
