import type { TestResult } from '../../tests/support/report/index.js';

export interface SlitherElement {
  source_mapping: {
    filename_absolute: string;
    filename_relative: string;
    filename_short: string;
    lines: number[];
  };
  type: string;
  name: string;
  check: string;
  description: string;
  id: number;
  impact: string;
  confidence: string;
}

export interface SlitherDetector {
  check: string;
  description: string;
  impact: string;
  confidence: string;
  elements: SlitherElement[];
}

export interface SlitherReport {
  success: boolean;
  error: string | null;
  detectors: SlitherDetector[];
}

/** Slither nests its findings under `results.detectors`; `results` is `{}` when there are none. */
export const parseSlitherReport = (content: string): SlitherReport => {
  const data = JSON.parse(content) as {
    success?: boolean;
    error?: string | null;
    results?: { detectors?: SlitherDetector[] };
  };
  return {
    success: data.success === true,
    error: data.error ?? null,
    detectors: data.results?.detectors ?? [],
  };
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

const createFindingResult = (detector: SlitherDetector, index: number): TestResult => {
  // Same threshold as `--fail-high`: any High impact finding fails, whatever its confidence.
  const isHighImpact = detector.impact === 'High';

  return {
    // One check can report several findings, so the position keeps each id unique.
    testId: `slither-finding-${index + 1}-${detector.check}`,
    status: isHighImpact ? 'failed' : 'passed',
    error: isHighImpact ? `High impact finding: ${detector.description}` : undefined,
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

export const convertToTestResults = (report: SlitherReport): TestResult[] => {
  const results: TestResult[] = [];

  results.push(createExecutionResult(report));

  results.push(...report.detectors.map((d, i) => createFindingResult(d, i)));

  results.push(...createSummaryResults(report.detectors));

  return results;
};
