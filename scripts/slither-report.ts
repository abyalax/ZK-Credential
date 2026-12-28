/**
 * Runs Slither static analysis and writes the results using the test report infrastructure.
 *
 * Usage: pnpm slither
 */

import { exec } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import { writeTestResults } from '../tests/support/report/index.js';
import { convertToTestResults, parseSlitherReport, type SlitherReport } from './utils/slither-results.js';

const execAsync = promisify(exec);

const REPORT_PATH = 'report/slither-report.json';

/** Returns the command's error message, or `null` when it exits cleanly. */
const runSlither = async (): Promise<string | null> => {
  // Slither refuses to overwrite an existing JSON file, which would leave a stale report behind.
  await rm(REPORT_PATH, { force: true });
  try {
    await execAsync(
      `uv run --project . slither contracts/src --compile-force-framework solc --solc-remaps "@openzeppelin=node_modules/@openzeppelin" --fail-high --json ${REPORT_PATH}`,
    );
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

/** `--fail-high` exits non-zero but still writes the report, so read it whatever the exit code was. */
const readSlitherReport = async (commandError: string | null): Promise<SlitherReport> => {
  try {
    return parseSlitherReport(await readFile(REPORT_PATH, 'utf-8'));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { success: false, error: commandError ?? `Failed to read slither report: ${reason}`, detectors: [] };
  }
};

const main = async (): Promise<void> => {
  console.log('Ensuring report directory exists...');
  await mkdir('report', { recursive: true });

  console.log('Running Slither static analysis...');
  const commandError = await runSlither();

  console.log('Reading Slither report...');
  const slitherReport = await readSlitherReport(commandError);

  console.log('Writing test report...');
  const testReport = await writeTestResults('slither', convertToTestResults(slitherReport), {
    slitherSuccess: slitherReport.success,
    slitherError: slitherReport.error,
    totalFindings: slitherReport.detectors.length,
  });

  console.log(`\nSlither report generated at: ${testReport.generatedAt}`);
  console.log(`Total findings: ${slitherReport.detectors.length}`);
  console.log(`Summary: ${testReport.summary.passed} passed, ${testReport.summary.failed} failed`);

  if (commandError !== null || !slitherReport.success) {
    console.error('Slither failed:', commandError ?? slitherReport.error);
    process.exitCode = 1;
  }
};

await main();
