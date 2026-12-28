import { mkdir } from 'node:fs/promises';
import { generateTimestamp } from '../../../experiments/results-utils.js';
import { buildTestReport } from './build-test-report.js';
import { resolveTestResultsPath, type TestReport, type TestResult } from './index.js';
import { logTestResults } from './log-test-results.js';
import { serializeTestReport, serializeTestResultsCsv } from './serialize-test-results.js';
import { writeTestResultFiles } from './write-test-result-files.js';

export const writeTestResults = async (
  suite: string,
  results: TestResult[],
  metadata?: Record<string, unknown>,
): Promise<TestReport> => {
  const timestamp = generateTimestamp();
  const resultsDir = resolveTestResultsPath(timestamp, suite);
  const fileName = suite.replace(/\s+/g, '-').toLowerCase();

  await mkdir(resultsDir, { recursive: true });

  const report = buildTestReport(suite, results, metadata);

  const jsonContent = serializeTestReport(report);
  const csvContent = serializeTestResultsCsv(results);

  await writeTestResultFiles(resultsDir, fileName, jsonContent, csvContent);

  logTestResults(timestamp, suite, fileName, report.summary);

  return report;
};
