import type { TestReport } from './index.js';

export const logTestResults = (timestamp: string, suite: string, fileName: string, summary: TestReport['summary']): void => {
  console.log(`\nTest results written to: experiments/results/${timestamp}/tests/${suite}/`);
  console.log(`  - ${fileName}.json`);
  console.log(`  - ${fileName}.csv`);
  console.log(`Summary: ${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped`);
};
