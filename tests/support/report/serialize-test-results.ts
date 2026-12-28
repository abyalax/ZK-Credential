import type { TestReport, TestResult } from './index.js';

const stringifyBigInt = (_: string, value: unknown) => (typeof value === 'bigint' ? value.toString() : value);

export const serializeTestReport = (report: TestReport): string => `${JSON.stringify(report, stringifyBigInt, 2)}\n`;

export const serializeTestResultsCsv = (results: TestResult[]): string => {
  const header = ['test_id', 'status', 'duration_ms', 'error', 'metadata'];

  const rows = results.map((result) => [
    result.testId,
    result.status,
    result.durationMs ?? '',
    result.error ?? '',
    result.metadata ? JSON.stringify(result.metadata, stringifyBigInt) : '',
  ]);

  return `${[header.join(','), ...rows.map((row) => row.join(','))].join('\n')}\n`;
};
