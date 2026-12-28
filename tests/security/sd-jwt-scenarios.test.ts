import { afterAll, describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../experiments/scenarios/catalog.js';
import { createSdWorld, SD_NOT_APPLICABLE, SD_SCENARIOS } from '../../experiments/scenarios/sd-jwt.js';
import { writeTestResults, type TestResult } from '../support/test-results.js';

/**
 * P5 for the SD-JWT baseline (D9). Needs no ZK artifacts, so it runs in `pnpm test`.
 * Every attack is rejected for the stated reason; every honest presentation is accepted.
 */

describe('SD-JWT baseline attack scenarios', () => {
  const world = createSdWorld();
  const testResults: TestResult[] = [];

  afterAll(async () => {
    // Write test results to files
    await writeTestResults('security-sd-jwt-scenarios', testResults);
  });

  for (const scenario of SD_SCENARIOS) {
    it(`${scenario.id}: ${scenario.kind === 'honest' ? 'accepted' : `rejected (${scenario.reason})`}`, async () => {
      const started = performance.now();
      const outcome = await scenario.run(world);
      const durationMs = Math.round(performance.now() - started);
      const passed = outcome.accepted === (scenario.kind === 'honest') && outcome.reason === scenario.reason;

      testResults.push({
        testId: `sd-jwt:${scenario.id}`,
        status: passed ? 'passed' : 'failed',
        durationMs,
        error: passed ? undefined : `Expected ${scenario.kind === 'honest' ? 'accepted' : 'rejected'}, got ${outcome.accepted ? 'accepted' : 'rejected'}`,
        metadata: {
          scenarioId: scenario.id,
          kind: scenario.kind,
          expectedAccepted: scenario.kind === 'honest',
          actualAccepted: outcome.accepted,
          expectedReason: scenario.reason,
          actualReason: outcome.reason,
        },
      });

      expect(outcome.accepted).toBe(scenario.kind === 'honest');
      expect(outcome.reason).toBe(scenario.reason);
    });
  }

  it('accounts for every catalog scenario: covered, SD-specific, or listed as not applicable', () => {
    const covered = new Set(SD_SCENARIOS.map((scenario) => scenario.id));
    const missing = SCENARIOS.map((scenario) => scenario.id).filter((id) => !(covered.has(id) || id in SD_NOT_APPLICABLE));
    const passed = missing.length === 0;

    testResults.push({
      testId: 'sd-jwt-coverage-check',
      status: passed ? 'passed' : 'failed',
      error: passed ? undefined : `Missing scenarios: ${missing.join(', ')}`,
      metadata: {
        totalScenarios: SCENARIOS.length,
        coveredScenarios: SD_SCENARIOS.length,
        notApplicableCount: Object.keys(SD_NOT_APPLICABLE).length,
        missingScenarios: missing,
      },
    });

    expect(missing).toEqual([]);
  });
});
