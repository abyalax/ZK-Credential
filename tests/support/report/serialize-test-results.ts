import type { TestReport, TestResult } from './index.js';

const stringifyBigInt = (_: string, value: unknown) => (typeof value === 'bigint' ? value.toString() : value);

export const serializeTestReport = (report: TestReport): string => `${JSON.stringify(report, stringifyBigInt, 2)}\n`;

/** RFC 4180: quote a field that holds a comma, quote or line break, and double its quotes. */
const escapeCsvField = (value: string | number): string => {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export const serializeTestResultsCsv = (results: TestResult[]): string => {
  const header = ['test_id', 'status', 'duration_ms', 'error', 'metadata'];

  const rows = results.map((result) => [
    result.testId,
    result.status,
    result.durationMs ?? '',
    result.error ?? '',
    result.metadata ? JSON.stringify(result.metadata, stringifyBigInt) : '',
  ]);

  return `${[header.join(','), ...rows.map((row) => row.map(escapeCsvField).join(','))].join('\n')}\n`;
};
