/**
 * Runs Slither static analysis and writes the results using the test report infrastructure.
 *
 * Usage: pnpm slither:report
 */

import { exec } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { type TestResult, writeTestResults } from '../tests/support/report/index.js';

const execAsync = promisify(exec);

interface SlitherElement {
  source_mapping: {
    filename_absolute: string;
    filename_relative: string;
    filename_short: string;
    lines: [number, number];
  };
  type: string;
  name: string;
  check: string;
  description: string;
  id: number;
  impact: string;
  confidence: string;
}

interface SlitherDetector {
  check: string;
  description: string;
  impact: string;
  confidence: string;
  elements: SlitherElement[];
}

interface SlitherReport {
  success: boolean;
  error: string | null;
  detectors: SlitherDetector[];
}

const runSlither = async (): Promise<{ success: boolean; error: string | null }> => {
  try {
    await execAsync(
      'uv run --project . slither contracts/src --compile-force-framework solc --solc-remaps "@openzeppelin=node_modules/@openzeppelin" --fail-high --json report/slither-report.json',
    );
    return {
      success: true,
      error: null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      success: false,
      error: errorMessage,
    };
  }
};

const readSlitherReport = async (): Promise<SlitherReport> => {
  try {
    const content = await readFile('report/slither-report.json', 'utf-8');
    const data = JSON.parse(content) as { detectors: SlitherDetector[] };
    return {
      success: true,
      error: null,
      detectors: data.detectors || [],
    };
  } catch (error) {
    throw new Error(`Failed to read slither report: ${error instanceof Error ? error.message : String(error)}`);
  }
};

const createExecutionResult = (report: SlitherReport): TestResult => ({
  testId: 'slither-execution',
  status: report.success ? 'passed' : 'failed',
  error: report.error ?? undefined,
  metadata: {
    success: report.success,
    error: report.error,
  },
});

const createFindingResult = (detector: SlitherDetector): TestResult => {
  const isHighImpact = detector.impact === 'High';
  const isHighConfidence = detector.confidence === 'High';

  return {
    testId: `slither-finding-${detector.check}`,
    status: isHighImpact && isHighConfidence ? 'failed' : 'passed',
    error: isHighImpact && isHighConfidence ? `High impact finding: ${detector.description}` : undefined,
    metadata: {
      check: detector.check,
      description: detector.description,
      impact: detector.impact,
      confidence: detector.confidence,
      elementCount: detector.elements.length,
      locations: detector.elements.map((e) => ({
        file: e.source_mapping.filename_short,
        lines: e.source_mapping.lines,
      })),
    },
  };
};

const createSummaryResults = (detectors: SlitherDetector[]): TestResult[] => {
  const highImpactFindings = detectors.filter((d) => d.impact === 'High').length;
  const mediumImpactFindings = detectors.filter((d) => d.impact === 'Medium').length;
  const lowImpactFindings = detectors.filter((d) => d.impact === 'Low').length;

  return [
    {
      testId: 'slither-summary-high-impact',
      status: highImpactFindings === 0 ? 'passed' : 'failed',
      error: highImpactFindings > 0 ? `${highImpactFindings} high impact findings found` : undefined,
      metadata: {
        count: highImpactFindings,
      },
    },
    {
      testId: 'slither-summary-medium-impact',
      status: 'passed',
      metadata: {
        count: mediumImpactFindings,
      },
    },
    {
      testId: 'slither-summary-low-impact',
      status: 'passed',
      metadata: {
        count: lowImpactFindings,
      },
    },
    {
      testId: 'slither-summary-total-findings',
      status: 'passed',
      metadata: {
        total: detectors.length,
        high: highImpactFindings,
        medium: mediumImpactFindings,
        low: lowImpactFindings,
      },
    },
  ];
};

const convertToTestResults = (report: SlitherReport): TestResult[] => {
  const results: TestResult[] = [];

  results.push(createExecutionResult(report));

  for (const detector of report.detectors) {
    results.push(createFindingResult(detector));
  }

  results.push(...createSummaryResults(report.detectors));

  return results;
};

const main = async (): Promise<void> => {
  console.log('Ensuring report directory exists...');
  await mkdir('report', { recursive: true });

  console.log('Running Slither static analysis...');
  const executionResult = await runSlither();

  if (!executionResult.success) {
    console.error('Slither execution failed:', executionResult.error);
    const testResults = convertToTestResults({
      success: false,
      error: executionResult.error,
      detectors: [],
    });
    const testReport = await writeTestResults('slither', testResults, {
      slitherSuccess: false,
      slitherError: executionResult.error,
      totalFindings: 0,
    });
    console.log(`\nSlither report saved to: ${testReport.generatedAt}`);
    process.exit(1);
  }

  console.log('Reading Slither report...');
  const slitherReport = await readSlitherReport();

  console.log('Converting to test results...');
  const testResults = convertToTestResults(slitherReport);

  console.log('Writing test report...');
  const testReport = await writeTestResults('slither', testResults, {
    slitherSuccess: slitherReport.success,
    slitherError: slitherReport.error,
    totalFindings: slitherReport.detectors.length,
  });

  console.log(`\nSlither report saved to: ${testReport.generatedAt}`);
  console.log(`Total findings: ${slitherReport.detectors.length}`);
  console.log(`Summary: ${testReport.summary.passed} passed, ${testReport.summary.failed} failed`);
};

await main();
